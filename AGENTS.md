# Chrome Hacks

A single Manifest V3 extension, loaded unpacked in Brave/Chrome, that houses every browser fix the owner cares about. Each top-level directory is one self-contained feature; `manifest.json` and the root `background.js` wire them together.

## Architecture

- `manifest.json` declares permissions and the static content scripts. It is the authoritative inventory of supported sites.
- `background.js` is the module service worker entry; it only imports each feature's `background.js`.
- `site-overrides/` holds per-site CSS and JS fixes that always apply.
- `allow-interactions/` re-enables selection, copying, and the browser's right-click menu on sites the user opts into. It owns the toolbar icon.

### site-overrides

- `sites/<hostname>/` contains `styles.css` and/or `fix.js`, each loaded through a `content_scripts` entry in `manifest.json`.

### allow-interactions

- Clicking the toolbar icon toggles the current tab's site. The change applies in place, with no reload, to every open document on that hostname, including iframes in other sites' tabs. Every tab on an allowed site shows a green `ON` badge, and the icon tooltip names the site and what a click does.
- Each allowed site is a dynamically registered content script (`content.js`) whose id is the hostname. The registry (`chrome.scripting.getRegisteredContentScripts`) is the only state.
- The `data-allow-interactions` marker on `<html>` is what activates the feature in a document. `content.js` sets it on page load. `syncMarker` sets or clears it in a document from the registry and that document's own `location.hostname`, so frames on other hosts keep their own state. A toggle runs `syncMarker` in every frame of every open web tab; a page restored from the back-forward cache asks for it from `listeners.js` on `pageshow`.
- `listeners.js` runs statically in every frame at `document_start`, before any page script, so its capture-phase `window` listeners precede every page handler. While the marker is set they stop propagation of `copy`, `selectstart`, and `contextmenu`, so page handlers never cancel them. `cut` and `paste` are left alone because editors depend on them.
- Static content scripts reach only pages loaded after installation, so `onInstalled` injects `listeners.js` into open tabs. Window capture listeners those pages added earlier still run first, until the page reloads.
- The background inserts `content.css` as a `USER`-origin stylesheet, which outranks every page rule including inline and more specific `!important` ones. Its selector is scoped to the marker, so it is inert in unmarked documents and an injection that lands on whatever page a frame has navigated to is harmless. A document requests it when its marker first appears.
- Chrome clears tab-specific badges on navigation, so `tabs.onUpdated` reapplies each tab's badge.

## Invariants

- All content scripts on a page share one top-level scope per extension. A script must not reuse a top-level name from another script; a collision makes the later script fail with `Identifier '…' has already been declared`. `listeners.js` runs on every page, so its names would collide with any site's `fix.js`; it declares none.
- No `web_accessible_resources`. Without them, pages cannot probe for the extension by ID; its only observable traces are its effects on sites where it runs.
- The toolbar click acts only on `http(s)` tabs; other tabs (blank, `file://`, `chrome://`) are ignored.

## Extending

- New site: create `site-overrides/sites/<hostname>/` and add a `content_scripts` entry listing its CSS and `fix.js` at `document_start`.
- New feature: create `<feature>/` with its content scripts; add a `content_scripts` entry in `manifest.json` and/or import its `background.js` from the root `background.js`.

## Testing

- Chrome 137+ ignores `--load-extension`; Brave does too. Load the unpacked extension through the DevTools protocol instead: `puppeteer-core` with `pipe: true, enableExtensions: true` and `browser.installExtension(path)` against `/Applications/Google Chrome.app`, using a throwaway `userDataDir`.
- The service worker target appears before extension APIs are bound; poll until `typeof chrome === 'object'` before evaluating in it.
- The toolbar icon is browser UI that DevTools cannot drive. Tests dispatch the click handler's work from the service worker (`chrome.action.onClicked` listeners cannot be fired directly) and verify the page effects and `chrome.action.getBadgeText({ tabId })`.
- Extensions installed via DevTools do not survive a browser restart, and `chrome.runtime.reload()` does not bring them back; reinstalling from the same path reuses the same ID and storage.
- Claude in Chrome cannot load unpacked extensions or click the toolbar, so it is not useful for end-to-end tests here.

## Gotchas

- An unpacked extension's ID is a hash of its directory path, so moving the checkout changes the ID and loses its registered scripts.
- Whether registered content scripts survive reloading the unpacked extension in `brave://extensions` is unverified.
