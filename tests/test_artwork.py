"""Tests of artwork.py on a temporary database. Standard library only."""
import base64
import importlib.util
import json
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from types import SimpleNamespace

SOURCE = Path(__file__).resolve().parents[1] / "artwork.py"
SAMPLES = {
    "png": b"\x89PNG\r\n\x1a\n" + b"p" * 20,
    "jpeg": b"\xff\xd8\xff" + b"j" * 20,
    "gif": b"GIF89a" + b"g" * 20,
    "webp": b"RIFF\x10\x00\x00\x00WEBP" + b"w" * 20,
}
LIMIT = 8 * 1024 * 1024


def url(raw, mime="png"):
    return "data:image/" + mime + ";base64," + base64.b64encode(raw).decode()


class Case(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        # The database lives beside the plugin folder, so give the script a folder of its own.
        self.script = Path(folder.name) / "stash-ember" / "artwork.py"
        self.script.parent.mkdir()
        shutil.copyfile(SOURCE, self.script)
        self.db = Path(folder.name) / "stash-ember-art.sqlite"
        spec = importlib.util.spec_from_file_location("artwork_under_test", self.script)
        self.module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.module)
        # artwork.py closes its connection by exiting. In this process, close it for it.
        self.module.sqlite3 = SimpleNamespace(connect=self.connect)

    def connect(self, *args, **options):
        db = sqlite3.connect(*args, **options)
        self.addCleanup(db.close)
        return db

    def op(self, action, **args):
        return self.module.operation({"action": action, **args})

    def read(self, *keys):
        return self.op("read", keys=list(keys))

    def refused(self, action, **args):
        with self.assertRaises(Exception, msg=repr((action, args))[:200]):
            self.op(action, **args)

    def sql(self, statement, rows):
        db = sqlite3.connect(self.db)
        try:
            with db:
                db.executemany(statement, rows)
        finally:
            db.close()


class Artwork(Case):
    def test_database_is_kept_outside_the_plugin_folder(self):
        self.assertEqual(self.module.DB, self.db.resolve())

    def test_every_format_round_trips(self):
        for number, (mime, raw) in enumerate(SAMPLES.items(), 1):
            key = "tags/%d" % number
            self.assertIs(self.op("save", key=key, value=url(raw, mime)), True)
            self.assertEqual(self.read(key), {key: url(raw, mime)})

    def test_old_gif_signature(self):
        self.assertTrue(self.op("save", key="tags/1", value=url(b"GIF87a..", "gif")))

    def test_misleading_extension_is_stored_as_its_real_type(self):
        for number, (mime, raw) in enumerate(SAMPLES.items(), 1):
            for action, kind in (("save", "tags"), ("import", "studios")):
                key = "%s/%d" % (kind, number)
                self.assertIs(self.op(action, key=key, value=url(raw, "jpeg" if mime == "png" else "png")), True)
                self.assertEqual(self.read(key), {key: url(raw, mime)})
        for mime in ("svg+xml", "bmp", "PNG"):
            self.refused("save", key="tags/1", value=url(SAMPLES["png"], mime))

    def test_save_replaces_import_does_not_reset_clears(self):
        first, second = url(SAMPLES["png"]), url(SAMPLES["jpeg"], "jpeg")
        self.assertIs(self.op("import", key="studios/1", value=first), True)
        self.assertIs(self.op("import", key="studios/1", value=second), False)
        self.assertEqual(self.read("studios/1"), {"studios/1": first})
        self.assertIs(self.op("save", key="studios/1", value=second), True)
        self.assertEqual(self.read("studios/1"), {"studios/1": second})
        self.assertIs(self.op("reset", key="studios/1"), True)
        self.assertIs(self.op("reset", key="studios/1"), True)
        self.assertEqual(self.read("studios/1"), {"studios/1": None})
        self.assertIs(self.op("import", key="studios/1", value=second), True)

    def test_kinds_do_not_mix(self):
        self.op("save", key="tags/1", value=url(SAMPLES["png"]))
        self.assertEqual(self.read("studios/1", "performers/1"), {"studios/1": None, "performers/1": None})

    def test_hostile_keys(self):
        for key in ("tags/0", "tags/01", "tags/-1", "tags/1\n", " tags/1", "tags/1 ", "Tags/1", "scenes/1", "tags/", "/1", "tags/1/2",
                    "tags/../1", "tags/1' OR '1'='1", "tags/\u0661", "tags/" + "9" * 20, "", None, 1, True, ["tags/1"], {"tags": 1}):
            self.refused("read", keys=[key])
            self.refused("reset", key=key)
            self.refused("save", key=key, value=url(SAMPLES["png"]))
        self.assertEqual(self.read("tags/" + "9" * 19), {"tags/" + "9" * 19: None})

    def test_hostile_images_are_refused_and_keep_the_old_one(self):
        good = url(SAMPLES["png"])
        self.op("save", key="tags/1", value=good)
        body = good.split(",")[1]
        for value in (
                url(b"<svg onload=alert(1)>", "svg+xml"), url(b"<script>"), url(b""), "", ",", "data:image/png;base64", body,
                url(b"RIFF\x10\x00\x00\x00WAVEdata", "webp"),
                "data:text/html;base64," + body, "data:image/png;charset=x;base64," + body, "DATA:image/png;base64," + body,
                "https://example.test/a.png", "file:///etc/passwd", good + "\n", good + "!", good + "," + body, good[:-1],
                None, 5, [good], {"a": good}):
            for action in ("save", "import"):
                self.refused(action, key="tags/1", value=value)
        self.assertEqual(self.read("tags/1"), {"tags/1": good})

    def test_size_limit(self):
        head = SAMPLES["png"]
        self.assertTrue(self.op("save", key="tags/1", value=url(head + bytes(LIMIT - len(head)))))
        self.refused("save", key="tags/2", value=url(head + bytes(LIMIT - len(head) + 1)))
        self.refused("save", key="tags/2", value=url(head + bytes(2 * LIMIT)))
        self.assertEqual(self.read("tags/2"), {"tags/2": None})

    def test_read_takes_1_to_100_keys_and_ignores_duplicates(self):
        keys = ["tags/%d" % n for n in range(1, 102)]
        self.assertEqual(list(self.read(*keys[:100])), keys[:100])
        self.assertEqual(self.read("tags/1", "tags/1"), {"tags/1": None})
        for wrong in (keys, [], None, "tags/1", {"tags/1": 1}):
            self.refused("read", keys=wrong)

    def test_large_reads_stop_early_so_that_the_caller_can_go_on(self):
        large = SAMPLES["png"] + bytes(5 * 1024 * 1024)
        for number in (1, 2):
            self.op("save", key="tags/%d" % number, value=url(large))
        self.assertEqual(list(self.read("tags/9", "tags/1", "tags/2", "tags/3")), ["tags/9", "tags/1"])
        self.assertEqual(list(self.read("tags/2", "tags/3")), ["tags/2", "tags/3"])

    def test_unknown_or_incomplete_requests(self):
        for action in ("", "delete", "READ", None, 1):
            self.refused(action, key="tags/1", value=url(SAMPLES["png"]))
        self.refused("read")
        self.refused("save", key="tags/1")
        self.refused("reset")
        with self.assertRaises(Exception):
            self.module.operation({})


class Review(Case):
    COLUMNS = "INSERT INTO studio_choices (id,studio,label,name,source,link,image) VALUES (?,?,?,?,?,?,?)"

    def kept(self):
        return self.op("reviewList")["kept"]

    def test_empty(self):
        self.assertEqual(self.op("reviewList"), {"kept": [], "external": {}})

    def test_keep_and_undo_are_idempotent(self):
        for value, expected in ((True, ["7"]), (True, ["7"]), (False, []), (False, [])):
            self.assertIs(self.op("reviewKeep", id="7", value=value), True)
            self.assertEqual(self.kept(), expected)

    def test_hostile_choices(self):
        for studio in ("0", "07", "-1", "1\n", "1;DROP TABLE studio_review", "9" * 20, "", None, 7, ["7"]):
            self.refused("reviewKeep", id=studio, value=True)
        for value in (1, 0, "true", None, [True]):
            self.refused("reviewKeep", id="7", value=value)
        self.refused("reviewKeep", id="7")
        self.refused("reviewKeep", value=True)
        self.assertEqual(self.kept(), [])

    def test_external_profiles(self):
        self.op("reviewList")
        photo = url(SAMPLES["jpeg"], "jpeg")
        self.sql(self.COLUMNS, [("a", "7", "Studio", "Nom é", "Site", "https://example.test/a", photo),
                                ("b", "7", "Studio", "Other", "Site", "https://example.test/b", None)])
        profile = {"label": "Studio", "source": "Site"}
        self.assertEqual(self.op("reviewList")["external"], {"7": [
            {**profile, "id": "a", "name": "Nom é", "link": "https://example.test/a", "photo": True},
            {**profile, "id": "b", "name": "Other", "link": "https://example.test/b", "photo": False}]})
        self.assertEqual(self.op("reviewPortrait", id="a"), {"src": photo})
        for unknown in ("b", "c", "' OR 1=1 --"):
            self.assertEqual(self.op("reviewPortrait", id=unknown), {"src": None})
        self.refused("reviewPortrait")
        self.refused("reviewPortrait", id=["a"])


class Protocol(Case):
    """What Stash does: one process per request, JSON on stdin and stdout."""
    ERROR = {"error": "Ember artwork request failed"}

    def run_raw(self, data):
        done = subprocess.run([sys.executable, str(self.script)], input=data, capture_output=True, timeout=30)
        self.assertEqual((done.returncode, done.stderr), (0, b""))
        self.assertEqual(len(done.stdout.splitlines()), 1)
        return json.loads(done.stdout)

    def call(self, **args):
        # Stash also sends the connection details, which the script must ignore.
        result = self.run_raw(json.dumps({"server_connection": {"Port": 9999}, "args": args}).encode())
        return json.loads(result["output"])

    def test_requests_share_the_saved_data(self):
        value = url(SAMPLES["webp"], "webp")
        self.assertIs(self.call(action="save", key="tags/1", value=value), True)
        self.assertEqual(self.call(action="read", keys=["tags/1", "tags/2"]), {"tags/1": value, "tags/2": None})
        self.assertIs(self.call(action="reviewKeep", id="7", value=True), True)
        self.assertEqual(self.call(action="reviewList"), {"kept": ["7"], "external": {}})
        self.assertIs(self.call(action="reset", key="tags/1"), True)
        self.assertEqual(self.call(action="read", keys=["tags/1"]), {"tags/1": None})

    def test_largest_image(self):
        value = url(SAMPLES["png"] + bytes(LIMIT - len(SAMPLES["png"])))
        self.assertIs(self.call(action="save", key="tags/1", value=value), True)
        self.assertEqual(self.call(action="read", keys=["tags/1"]), {"tags/1": value})

    def test_bad_input_gets_one_neutral_error(self):
        for data in (b"", b"{", b"null", b"[]", b"{}", b'{"args":null}', b'{"args":[]}', b'{"args":{}}', b"\xff\xfe", b"[" * 100000,
                     b'{"args":{"action":"read","keys":["../../etc/passwd"]}}'):
            self.assertEqual(self.run_raw(data), self.ERROR, data[:40])

    def test_unreadable_database(self):
        self.db.write_bytes(b"not a database, " * 100)
        self.assertEqual(self.run_raw(b'{"args":{"action":"reviewList"}}'), self.ERROR)

    def test_simultaneous_requests(self):
        with ThreadPoolExecutor(8) as pool:
            done = list(pool.map(lambda n: self.call(action="save", key="tags/%d" % n, value=url(SAMPLES["png"])), range(1, 17)))
        self.assertEqual(done, [True] * 16)
        saved = self.call(action="read", keys=["tags/%d" % n for n in range(1, 17)])
        self.assertTrue(all(saved.values()))


if __name__ == "__main__":
    unittest.main()
