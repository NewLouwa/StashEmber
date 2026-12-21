# Stash Ember 0.4.0

[Français](fr/README.md)

A black and orange Stash theme with scene search, wide tag covers, a right-hand scene inspector and a scrollable toolbar. No external service, API key or runtime dependency. The search opens /scenes and assumes Stash is served at the site root.

## Appearance

Ember works on its own. It uses existing Stash images, filters and Home rows. It does not scan files, edit metadata or rank scenes.

Open Settings → Plugins → Stash Ember, choose your preferences and refresh the browser.

- **Compact grid** shows five scenes per row at the default zoom from 1350 px.
- **Plain headers** hides decorative backdrops. To show banners, enable native performer and studio background images in Stash and use profiles with artwork.
- **Hide extra search** keeps Stash's native search.
- **Reduce motion** disables Ember hover transitions.

## Recommended plugins, all optional

| Goal | Plugin |
|---|---|
| Personalized Home and similar scenes | Stash Discovery |
| Menu categories and pinned shortcuts | Stash Custom Links |
| Advanced filters and tag management | Better Tag |
| Audio tracks and subtitles | BetterPlayer |
| Music or animated media library | Stash Audio or Giffy |
| Movie tools or storage indicators | Movies Toolkit or Storage Bar |
| Viewing statistics, activity calendar and trends | Insights (recommended) |
| Duplicate detection and image review | Partial Duplicate Checker or Photo Review |
| Uploading videos from the browser | Video Uploader (in development, isolated testing only) |

Start with Discovery and Custom Links for personalized Home rows and a short toolbar. Install other plugins separately as needed. Each manages its own dependencies and settings. Custom Links stores pins and categories in the browser. The Discovery previews use local version 0.8.0. Catalog versions may differ.



## Install

- **Stash-Plugins.** Add [Stash-Plugins](https://newlouwa.github.io/Stash-Plugins/index.yml) once in Settings → Plugins if missing. Install Stash Ember from Available Plugins and use that same source for updates. Remove a manual copy before switching to the catalog.
- **Manual fallback.** Extract [the plugin ZIP](packages/stash-ember-0.4.0.zip) into a dedicated stash-ember folder inside your Stash plugins directory. The YAML, CSS and JS files belong side by side. Reload plugins in Settings → Plugins, then refresh your browser.

## Moving from the custom theme

Save both custom fields and their switches first. Remove only the Ember sections from Custom CSS and Custom JavaScript, including the optional Ember menu patch. Keep unrelated customizations. For marked installs remove the blocks from BEGIN Stash Ember through END Stash Ember. Enable the plugin and reload. The plugin detects an existing collapsed library menu at desktop widths. It does not create categories or change your plugin order.

To revert, uninstall through the same source, or remove only the dedicated folder for a manual install. Reload plugins and refresh. Restore your saved fields if you want the old theme back.

## Validation

[Local test results](TESTS.md)

![Stash Ember 0.1.0](captures/videos.png)

Original 0.1.0 preview with synthetic landscapes.
