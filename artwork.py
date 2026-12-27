"""Shared Ember artwork. Only accept raster bytes, never fetch user URLs."""
import base64
import json
import re
import sqlite3
import sys
from pathlib import Path

DB = Path(__file__).resolve().parents[1] / "stash-ember-art.sqlite"
LIMIT = 8 * 1024 * 1024


def check(key):
    if not isinstance(key, str) or not re.fullmatch(r"(tags|studios|performers)/[1-9][0-9]{0,18}", key):
        raise ValueError()


def operation(args):
    with sqlite3.connect(DB, timeout=8) as db:
        db.execute("CREATE TABLE IF NOT EXISTS art (id TEXT PRIMARY KEY, mime TEXT, data BLOB)")
        if args.get("action") in ("reviewList", "reviewKeep", "reviewPortrait"):
            db.execute("CREATE TABLE IF NOT EXISTS studio_review (studio TEXT PRIMARY KEY)")
            db.execute("CREATE TABLE IF NOT EXISTS studio_choices (id TEXT PRIMARY KEY, studio TEXT, label TEXT, name TEXT, source TEXT, link TEXT, image TEXT)")
            if args["action"] == "reviewPortrait":
                row = db.execute("SELECT image FROM studio_choices WHERE id=?", (args["id"],)).fetchone()
                return {"src": row[0] if row else None}
            if args["action"] == "reviewList":
                external = {}
                for key, studio, label, name, source, link, photo in db.execute(
                        "SELECT id,studio,label,name,source,link,image IS NOT NULL FROM studio_choices"):
                    external.setdefault(studio, []).append(dict(id=key, label=label, name=name, source=source, link=link, photo=bool(photo)))
                return {"kept": [r[0] for r in db.execute("SELECT studio FROM studio_review")], "external": external}
            studio, value = args["id"], args["value"]
            if not isinstance(studio, str) or not re.fullmatch(r"[1-9][0-9]{0,18}", studio) or not isinstance(value, bool):
                raise ValueError()
            db.execute("INSERT OR IGNORE INTO studio_review VALUES (?)" if value else
                       "DELETE FROM studio_review WHERE studio=?", (studio,))
            return True


        if args["action"] == "read":
            keys = args["keys"]
            if not isinstance(keys, list) or not 1 <= len(keys) <= 100:
                raise ValueError()
            results = {}
            size = 0
            for key in dict.fromkeys(keys):
                check(key)
                row = db.execute("SELECT mime,data FROM art WHERE id=?", (key,)).fetchone()
                if row and size and size + len(row[1]) > LIMIT:
                    break
                results[key] = None
                if row:
                    size += len(row[1])
                    results[key] = "data:image/" + row[0] + ";base64," + base64.b64encode(row[1]).decode("ascii")
            return results
        key = args["key"]
        check(key)
        if args["action"] == "reset":
            db.execute("DELETE FROM art WHERE id=?", (key,))
        elif args["action"] in ("save", "import"):
            value = args["value"]
            if len(value) > LIMIT * 4 // 3 + 64:
                raise ValueError()
            header, encoded = value.split(",", 1)
            raw = base64.b64decode(encoded, validate=True)
            signatures = {"jpeg": b"\xff\xd8\xff", "png": b"\x89PNG\r\n\x1a\n", "gif": (b"GIF87a", b"GIF89a"), "webp": b"RIFF"}
            mime = next(m for m, sig in signatures.items() if raw.startswith(sig))
            # Browsers name the type after the file extension, so only the signature decides what is stored.
            if len(raw) > LIMIT or header not in ["data:image/" + m + ";base64" for m in signatures] or (mime == "webp" and raw[8:12] != b"WEBP"):
                raise ValueError()
            sql = "INSERT OR IGNORE" if args["action"] == "import" else "INSERT OR REPLACE"
            if not db.execute(sql + " INTO art VALUES (?,?,?)", (key, mime, raw)).rowcount:
                return False
        else:
            raise ValueError()
        return True


if __name__ == "__main__":
    try:
        print(json.dumps({"output": json.dumps(operation(json.load(sys.stdin)["args"]))}))
    except Exception:
        print(json.dumps({"error": "Ember artwork request failed"}))

