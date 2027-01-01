# Stash Ember 0.10.0

[Français](fr/README.md)

Stash Ember brings a black and orange theme to Stash on desktop and mobile. Pick up a video where you left off, browse visual categories and reach playback actions just below the player.

## Previews

[![Home with watch progress and highly rated videos to replay](captures/0.7.2/en-home.png)](captures/0.7.2/en-home.png)

<table>
<tr><th width="43%">Library</th><th width="43%">Player</th><th width="14%">Mobile</th></tr>
<tr>
<td><a href="captures/0.7.2/en-library.png"><img src="captures/0.7.2/en-library.png" alt="Library" width="100%"></a></td>
<td><a href="captures/0.7.2/en-watch.png"><img src="captures/0.7.2/en-watch.png" alt="Player" width="100%"></a></td>
<td><a href="captures/0.7.2/en-mobile.png"><img src="captures/0.7.2/en-mobile.png" alt="Mobile" width="100%"></a></td>
</tr>
</table>

<table>
<tr>
<td width="50%"><strong>Studios</strong><br><a href="captures/0.7.2/en-studios.png"><img src="captures/0.7.2/en-studios.png" alt="Studios" width="100%"></a></td>
<td width="50%"><strong>Performers</strong><br><a href="captures/0.7.2/en-performers.png"><img src="captures/0.7.2/en-performers.png" alt="Performers" width="100%"></a></td>
</tr>
<tr>
<td width="50%"><strong>Categories</strong><br><a href="captures/0.7.2/en-categories.png"><img src="captures/0.7.2/en-categories.png" alt="Categories" width="100%"></a></td>
<td width="50%"><strong>Movie mode with Movies Toolkit</strong><br><a href="captures/0.7.2/en-movie.png"><img src="captures/0.7.2/en-movie.png" alt="Movie mode with Movies Toolkit" width="100%"></a></td>
</tr>
</table>

Select a screenshot to enlarge it. The demo runs Stash 0.32.1 in Docker with Custom Links and Giffy. Movie mode also uses Movies Toolkit to play the five scenes in sequence. The landscapes, profiles and viewing history are fictional.

## Install

1. In **Settings → Plugins**, add the [Stash-Plugins](https://newlouwa.github.io/Stash-Plugins/index.yml) source once. If switching from a manual installation, remove the manual copy of Ember first.
2. Under **Available Plugins**, install **Stash Ember** and refresh the browser. Use the same source for updates.

### Recommended plugins

**Start with Stash Discovery and Stash Custom Links** for personalized Home rows and navigation. Ember works on its own. Install each optional plugin separately for the features you want.

| Plugin | What it adds |
|---|---|
| **Stash Discovery** | Featured picks, similar videos and recommendations for the active profile. Use version 0.9.4 or later for both lists on the watch page. |
| **Stash Custom Links** | Illustrated menus and pinned shortcuts as shown in the previews. Pins and categories are saved in the browser. |
| **Movies Toolkit** | To try movie mode, open a movie with numbered scenes and choose **Play movie**. Movies Toolkit handles continuous playback and Ember displays the queue. |
| **Better Tag** | Advanced filters and categories below the player. |
| **BetterPlayer** | Audio track and subtitle selection. |
| **Insights** | Viewing statistics, activity calendar and trends if available from your plugin sources. |

Add **Giffy** for GIFs and WebM, **Stash Audio** for music, **Storage Bar** for disk usage, **Partial Duplicate Checker** for duplicates or **Photo Review** for image review. **Video Uploader** is in development for isolated testing only.

### Manual installation and requirements

- **Manual fallback.** Extract [the plugin ZIP](packages/stash-ember-0.10.0.zip) into a dedicated stash-ember folder inside your Stash plugins directory. The YAML, CSS, artwork.py and JS files belong side by side. Reload plugins in Settings → Plugins, then refresh your browser.

On Home, search opens `/scenes`. On a list page, the top bar searches only that list and replaces the Stash search field. On a performer, studio or category page, it searches the open tab. On phones, the magnifier opens the bar. On tablets, the magnifier shows away from lists and each list keeps the Stash field. Press `/` to reach the search from any page where the bar or its magnifier shows. Ember expects Stash at the site root. Shared artwork requires Python 3 with SQLite on the Stash server.

## Studio review

Open **Studios → Review studios**. Studios without a logo show a mosaic of scene stills. With one scene, Ember tries four video preview frames. Without usable stills the icon stays visible. Previews may show explicit content.

Check name and alias suggestions before confirming a portrait. This copies it to the studio for everyone. Keeping the preview records a shared decision without changing the studio. External suggestions require separately prepared server data. The theme never searches names online.

## Play a performer

Choose **Play all** on a performer page. Their videos play one after the other, newest first. Use **Previous** and **Next** below the video or in the player, or pick a video in the list beside it. **Exit playlist** keeps the current video and restores normal recommendations. Native player layout hides the list, but next and previous still work.

## Movie mode

The embedded Movie Splitter reader follows Ember colors on compatible versions. The standalone reader keeps its own appearance.

Choose **Play movie** on a group page with Movies Toolkit. Ember shows the queue in Movies Toolkit order and highlights the playing scene. **Exit movie** restores normal recommendations. Native player layout keeps the original Stash view.

**Similar movies** opens other group pages. Ember compares performers, studios and tags among recent matching groups. It excludes the current movie, empty groups and groups sharing any of its scenes. The row stays hidden when no other movie matches.

## Home history

**Continue watching** shows up to 12 recently played scenes with a saved position above zero and below 95% of the video. The orange bar shows progress. **Watch again** starts up to 12 previously played scenes rated at least 4/5 from the beginning. It excludes scenes in progress.

These rows use the shared Stash history across Discovery profiles and work without Discovery. Enable **Hide history rows** in Ember settings and refresh to hide them. Empty rows disappear automatically.

## Watch page

Below the player, near-square studio logos appear in a circle. Other logos use a rectangular frame that adapts to their proportions.

Open **Video information** under the player to access the original Stash tabs. The panel stays open or closed from one video to the next in the same browser tab, and Stash's tab shortcuts, such as `e` to edit, open it. Hover over a similar or recommended video for a silent preview. Ember keeps the still if the preview is missing or reduced motion is enabled.

On mobile, Movie Splitter groups resume, draft and export controls under **Actions**. Its back button follows the reader language.

Share and Timeline sit next to the studio. Categories below the actions use Better Tag when available. Choose + to show the remaining categories.

Discovery 0.9.4 ranks similar scenes and personal recommendations. Enable Both Discovery sections below player to move the right column below the player. Native player layout restores the original controls and lets Discovery manage its own grid. Without Discovery, Ember looks for scenes from the same studio or performer.

## Appearance

Ember works on its own. It uses existing Stash images, filters and Home rows. It does not scan files or rank scenes. It changes a studio only when you confirm a portrait in Studio review.

Open Settings → Plugins → Stash Ember, choose your preferences and refresh the browser.

- **Compact grid** shows five scenes per row at the default zoom from 1350 px and two per row on phones.
- **Plain headers** hides decorative backdrops.
- **Hide extra search** keeps Stash's native search.
- **Reduce motion** disables Ember hover transitions.

## Banners and categories

Open **Banner** on a studio or performer page. Choose a JPEG, PNG, GIF or WebP file up to 8 MB or preview a direct HTTPS image URL. If TPDB or StashDB is configured in Stash, click a source to request matching artwork. A studio may provide just a logo. Choose **Save**, or **Scene mosaic** to return to up to twelve associated thumbnails. These may contain explicit images. Turn on plain headers to hide the backdrop.

Stash tags keep their original metadata. Open a category and select **Choose cover** to replace its default graphic. This covers category tiles and headers only. Scenes on the page remain visible. All users of this instance share the artwork. Back up stash-ember-art.sqlite in the writable parent directory of the plugin. The browser copies linked images to the server. Use a file if the host does not allow copying (CORS) or to keep a GIF animated, since a linked GIF is saved as a still image. To import a 0.5.0 image, open the editor in the original browser, choose “Preview old browser image” and save. This option appears when the server has no cover. Reset applies to all devices, so Ember asks before deleting a saved image. A change made on another device can take a minute to appear.

## Discovery and playback

**Featured** reuses the mixed Discovery home shelf. With Discovery 0.9.4 or later, Ember requests up to 12 entries per section for the active profile. Enable **Native player layout** to disable the extra shelf. Profile counts come from Stash. Links open filtered Discovery pages and the Insights library. Custom Links enables a second desktop navigation row with illustrated menus.

## Moving from the custom theme

Save both custom fields and their switches first. Remove only the Ember sections from Custom CSS and Custom JavaScript, including the optional Ember menu patch. Keep unrelated customizations. For marked installs remove the blocks from BEGIN Stash Ember through END Stash Ember. Enable the plugin and reload. The plugin detects an existing collapsed library menu at desktop widths. It does not create categories or change your plugin order.

To revert, uninstall through the same source, or remove only the dedicated folder for a manual install. Reload plugins and refresh. Restore your saved fields if you want the old theme back.

## Validation

[Local test results](TESTS.md)
