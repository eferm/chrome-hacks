# Chrome Hacks

A personal Brave/Chrome extension that houses all the browser fixes I care about: per-site tweaks (narrower layouts, hidden annoyances, behavioral fixes) and generic features you switch on per site.

## Layout

```
manifest.json                      content scripts and permissions
background.js                      service worker entry; imports each feature's background module
site-overrides/                    per-site CSS and JS fixes
  background.js                    toolbar click: turns all site overrides on/off
  toggle.js                        applies the on/off state inside each page
  sites/<hostname>/                styles.css and/or fix.js for one site
allow-interactions/                re-enables selection, copying, and right-click, opt-in per site
```

## Using it

- **Site overrides:** click the toolbar icon to turn all site overrides on/off. An "OFF" badge shows when disabled.
- **Allow interactions:** on a site that blocks selecting, copying, or right-clicking (e.g. Synology DSM), right-click the toolbar icon → **Allow interactions on this site**. The page reloads with those re-enabled, and the site is remembered. **Stop allowing interactions on this site** undoes it.

## Adding a new site

1. Create `site-overrides/sites/<hostname>/` with `styles.css` and/or `fix.js`
2. Prefix all CSS selectors with `html:not(.chrome-hacks-off)` so the toggle works
3. Add an entry to the `content_scripts` array in `manifest.json`:
   ```json
   {
     "matches": ["*://<hostname>/*"],
     "css": ["site-overrides/sites/<hostname>/styles.css"],
     "js": ["site-overrides/toggle.js"],
     "run_at": "document_start"
   }
   ```
   Include `"site-overrides/sites/<hostname>/fix.js"` in the `js` array if the site needs JS fixes.
   All content scripts on a page share one top-level scope, so a `fix.js` must not reuse a top-level name from `toggle.js` or another script.
4. Reload the extension in `brave://extensions`

## Adding a new feature

1. Create `<feature>/` with its content scripts, plus a `background.js` if it needs one
2. Add a `content_scripts` entry in `manifest.json`, or import its `background.js` from the root `background.js`

## Installation

1. Clone this repo
2. Open `brave://extensions` (or `chrome://extensions`)
3. Enable **Developer mode** (toggle in the top-right corner)
4. Click **Load unpacked** and select the repo directory
