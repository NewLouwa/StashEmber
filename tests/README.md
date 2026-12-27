# Tests

Nothing to add to the repository. You need Python 3.10+ and, for the browser tests, Node 22+ and Playwright installed once for the whole machine:

```
npm install -g playwright
playwright install chromium
```

Run everything from the repository root:

```
python3 tests/check_repo.py
python3 tests/test_artwork.py
STASH_URL=http://127.0.0.1:9990 node --test --test-concurrency=2 tests/browser/*.test.mjs
```

On Windows, use `python` and set the address first: `$env:STASH_URL='http://127.0.0.1:9990'`. Set `PYTHON` if the interpreter has another name.

- `check_repo.py`: manifest, English and French setting texts, JavaScript syntax, CSS braces.
- `test_artwork.py`: every operation of `artwork.py`, hostile input and the stdin/stdout protocol, on a temporary database.
- `browser/`: the theme in a real Stash. One to two minutes. Add `--test-name-pattern="Share"` to run part of it.

## The Stash used by the browser tests

Use a disposable Stash 0.32.1 on this machine, without a login, with the Stash Ember plugin installed and a few scenes (with sprites), studios, performers and tags. The tests refuse any address that is not local and are skipped without `STASH_URL`. A test whose kind of item is missing from the library is skipped.

The page gets `Ember.js` and `Ember.css` from this working tree, not the installed copies. Language, settings and companion plugins are simulated in the browser. Changes are intercepted before they reach Stash: artwork goes to this tree's `artwork.py` on a temporary database.

Companion plugins (Discovery, Movies Toolkit, Custom Links) are small stand-ins written from what `Ember.js` expects. They do not prove that the real plugins work.

## Known bugs

A test marked `todo` describes a bug that is still there: it fails without failing the run. Remove the mark with the fix.
