# Local checks

No report was recorded here for 0.7.2, 0.7.3, 0.8.0 and 0.8.1.

## 0.5.0

Stash 0.32.1 on Windows with a disposable library and synthetic images. Verified catalog install, upgrade from 0.4.0, removal, studio and performer mosaics, local file previews, persistence after reload and category graphics. Discovery and Insights integration checks used their browser interfaces. No media or settings from a real library are included.

## 0.5.1

Stash 0.32.1 with Python 3.12. Verified file upload, reload, display in a separate mobile browser context and reset for studio, performer and category artwork in a disposable library.

## 0.6.0 preview

Isolated Stash 0.32.1 with Discovery 0.9.4. At 1440 and 390 px, ten synthetic scenes yielded five similar and four personalized links with no overlap or current scene. Checked native layout, stacking, details, timeline and legacy script fallback.

Release check passed with Better Tag expansion, built-in category fallback, Discovery 0.9.4, legacy 0.9.3 and disabled Discovery script.

## 0.7.0

Stash 0.32.1 and Discovery 0.9.6 with synthetic media at 1440 and 390 px. Five resumes and three replays had no overlap. Checked playback from 33 seconds, restart of an almost finished scene and disabling history rows.

Movie mode on isolated Stash 0.32.1 with the Movies Toolkit development script and Discovery 0.9.7. Checked the Home logo during click, queue order, manual selection, automatic playback and advancement, exclusion of a shared-scene edition, and restoration of Discovery on exit at 1440 and 390 px.

## 0.7.1

Checked studio logo sizing on scene and studio pages at 390 and 1440 px, thumbnail layouts with synthetic images, and the native pagination dropdown, disabled controls and zoom accent.

## 0.8.2

Stash 0.32.1 with synthetic media at 390, 800 and 1440 px, without other plugins. Checked the scoped search bar on the eight list pages and a performer tab, clearing, browser back, direct links with a search term, multiple selection, the `/` shortcut, Home search and the Hide extra search class. Phone search row checked at 320, 360, 390 and 430 px.

Before and after comparison of four fixes: native player layout keeps the Stash column order, Reduce motion stops hover previews, and entries hidden from the menu leave the Ember bar and return with it. The menu check simulated Custom Links.

## 0.8.3

Stash 0.32.1 with synthetic media at 390, 800 and 1440 px, without other plugins, using the release ZIP. The Share, Timeline, studio and category row was checked on a video with recommendations, the only video of its studio, and a video without studio or performer. Checked link copying, Timeline toggling and the native player layout. Simulated Discovery answers covered similar videos only, both sections, no result and an error.

## 0.9.0

Automated tests now live in the repository. [How to run them](tests/README.md).

- `check_repo.py`: manifest, setting texts in both languages, JavaScript syntax and CSS braces.
- `test_artwork.py`: every `artwork.py` operation, hostile input and simultaneous requests on a temporary database.
- `browser/`: Home, menus, search, watch page, artwork editor and studio review in a disposable Stash 0.32.1. Companion plugins are simulated. These tests do not prove that the real ones work.

Results on 2026-12-27, theme files at commit 58ae63b, version number still 0.8.3: `check_repo.py` passed and `test_artwork.py` passed its 21 tests. The browser suite ran three times in a row on a disposable library with synthetic media, two test files at a time in headless Chromium on Linux: 96 of 96 passed each time, none skipped, in 102, 101 and 102 s. An earlier series had one failure in its third run: Stash's player took the focus while a test was typing. That test now waits for the player.

The 19 tests added last were also run on the theme before those fixes (commit 6ec07a4), where all of them fail. A test stops at its first failure, so for those covering several sizes or languages only the first failing case is proven there.

Not tested: the real companion plugins, Firefox, Safari, real phones and tablets, Windows, a Stash with a login or under a sub-path, and real StashDB or TPDB answers. Known limit: the tab title can keep the name of a video when leaving it on the very first visit, with an empty browser cache. Stash does the same with its own links.

Also checked in the browser on Stash 0.32.1 with synthetic media: a PNG named `photo.jpg` is saved as a category cover, and an SVG named `.png` is refused. Compact grid shows two scenes per row at 320, 390 and 430 px and five at 1350 and 1440 px.

The release ZIP was installed with the Stash plugin manager over 0.8.3 on a disposable instance: 96 browser tests and 21 Python tests pass on it. Going back to 0.8.3 through the plugin manager works, and a saved cover is still there.

## 0.9.1

Performer page with the real Performers Toolkit 0.70.0, next to Ratings Toolkit, Slideshow, Insights, Studios, Galleries and Scenes Toolkit, on a disposable Stash 0.32.1 with synthetic media; Discovery was simulated. In 0.9.0 the Body card covered the middle column at 1440 and 1660 px, and the Banner button covered the card's link. Checked after the fix: 390, 768, 1000, 1300 and 1660 px, collapsed header at 1660 px. A new browser test covers it with a copy of the toolkit's layout rules.

All 97 browser tests, the 21 Python tests and the repository check passed on 2026-12-28.

With Movies, Markers, Tags, Collections and Quick Tools added, no button or link was covered at 390 and 1660 px on Home, a video, the lists of videos, galleries and performers, and the pages of a studio, a group and a category (first screen only).

## 0.10.0

**Play all** on a performer page, on a disposable Stash 0.32.1 with synthetic media. Checked with real playback at 1440 px: next, previous, automatic advance at the end of a video, choosing a video in the list, and leaving the list without interrupting the video. At 390 px: start, next from the button below the video, and the layout. A performer with 51 videos was checked across the limit of 40 videos per page, with quotes, accents and symbols in the name. The performer page was also checked with the real Performers Toolkit at 390, 800, 1100 and 1440 px.

Not tested: the real Movies Toolkit next to this list, Firefox, Safari and real phones.

The repository check and the 21 Python tests passed on 2027-01-01. All 99 browser tests passed, over two runs: 93 in the full run, and the 6 others afterwards, because the test library was missing its previews and held extra videos without files.
