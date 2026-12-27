# Local checks

No report was recorded here for 0.7.2, 0.7.3, 0.8.0 and 0.8.1.

## Unreleased

Automated tests now live in the repository. [How to run them](tests/README.md).

- `check_repo.py`: manifest, setting texts in both languages, JavaScript syntax and CSS braces.
- `test_artwork.py`: every `artwork.py` operation, hostile input and simultaneous requests on a temporary database.
- `browser/`: Home, menus, search, watch page, artwork editor and studio review in a disposable Stash 0.32.1. Companion plugins are simulated. These tests do not prove that the real ones work.

Results for the release are not recorded yet.

Also checked in the browser on Stash 0.32.1 with synthetic media: a PNG named `photo.jpg` is saved as a category cover, and an SVG named `.png` is refused. Compact grid shows two scenes per row at 320, 390 and 430 px and five at 1350 and 1440 px.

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
