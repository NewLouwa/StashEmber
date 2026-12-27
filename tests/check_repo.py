"""Static checks of the plugin files. Needs only Python and Node."""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
problems = []


def check(condition, message):
    if not condition:
        problems.append(message)


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


manifest, script = read("stash-ember.yml"), read("Ember.js")
check(re.search(r"(?m)^version: \d+\.\d+\.\d+\s*$", manifest), "the manifest version is not X.Y.Z")

# Files named by the manifest exist and are part of the package.
cited = re.findall(r"\{pluginDir\}/([\w./-]+)", manifest) + re.findall(r"(?m)^\s+- ([\w./-]+\.(?:css|js))\s*$", manifest)
check(len(cited) >= 3, "the manifest should name its CSS, its JavaScript and artwork.py")
for name in cited:
    check((ROOT / name).is_file(), name + " is in the manifest but does not exist")
    check("'%s'" % name in read("build.ps1"), name + " is missing from build.ps1")

# Each setting: a type, "English / Français" texts, and a use in Ember.js.
settings = re.split(r"(?m)^  (\w+):\s*$", manifest.split("\nsettings:")[-1])[1:]
check(settings, "no setting found in the manifest")
for name, body in zip(settings[::2], settings[1::2]):
    check(re.search(r"(?m)^    type: (BOOLEAN|STRING|NUMBER)\s*$", body), name + ": missing type")
    for field in ("displayName", "description"):
        text = re.search(r'(?m)^    %s: "(.+)"\s*$' % field, body)
        halves = [half.strip() for half in text[1].split(" / ")] if text else []
        check(len(halves) == 2 and all(halves) and halves[0] != halves[1], "%s: %s must be \"English / Français\"" % (name, field))
    check(re.search(r"\b%s\b" % name, script), name + ": not used in Ember.js")
used = set(re.findall(r"\['stash-ember'\]\)?\?\.(\w+)", script)) | set(re.findall(r"\bopts\?\.(\w+)", script))
for name in sorted(used - set(settings[::2])):
    check(False, name + ": read by Ember.js but not declared in the manifest")

for path in sorted(ROOT.glob("*.js")):
    done = subprocess.run(["node", "--check", str(path)], capture_output=True, text=True)
    check(done.returncode == 0, path.name + " does not parse:\n" + done.stderr)

for path in sorted(ROOT.glob("*.css")):
    css = re.sub(r"/\*.*?\*/|\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*'", lambda m: "\n" * m[0].count("\n"), path.read_text(encoding="utf-8"), flags=re.S)
    check("/*" not in css, path.name + ": unclosed comment")
    depth = 0
    for number, line in enumerate(css.splitlines(), 1):
        for brace in re.findall(r"[{}]", line):
            depth += 1 if brace == "{" else -1
            if depth < 0:
                break
        if depth < 0:
            check(False, "%s:%d: unexpected }" % (path.name, number))
            break
    check(depth <= 0, "%s: %d unclosed {" % (path.name, depth))

print("\n".join(problems) or "Repository checks passed")
sys.exit(bool(problems))
