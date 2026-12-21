# Stash Ember 0.1.2

[Français](fr/README.md)

A black and orange theme for Stash 0.32.1. Two desktop navigation rows, widescreen tag covers, scene ratings and a right-hand inspector. The scene rating is your Stash rating scaled to 100. No tracking, API token, external assets or plugin required.

![Scenes](captures/videos.png)

## Install

1. Save a copy of your current custom CSS and JavaScript and note which switches are on.
2. Open Settings → Interface in Stash. Append the contents of [Ember.css](Ember.css) to Custom CSS, save and enable it.
3. Optionally append [Ember.js](Ember.js) on a new line in Custom JavaScript, save and enable it for the scene search and compact studio labels. Reload the page. Search opens /scenes with a q parameter and assumes a root installation. It navigates away from the current page.
4. To remove the theme, restore both original fields and switches, then reload.

## Scope

[Screen captures](captures) from an isolated Windows instance with synthetic media, French UI and Edge. No third-party plugins were installed. The default scene zoom uses four columns on desktop. Phone layout retains Stash's native menu and uses two scene columns. Home sections, filters and playback come from Stash. This theme adds no recommendations or media metadata. The compact toolbar scrolls horizontally when extra buttons are present. Only the navigation was checked with third-party plugins. Older versions and physical phones remain untested.


## Optional menu compatibility

Append [Ember-menu.css](Ember-menu.css) only if your existing custom menu already collapses below 1800 px. Standard Stash installations should skip this file. The screenshots illustrate the original 0.1.0 desktop layout with synthetic landscapes. Version 0.1.2 keeps the menu toggle visible while the utility buttons scroll on smaller screens.
