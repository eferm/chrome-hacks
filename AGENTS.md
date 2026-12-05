# Chrome Hacks

A single Manifest V3 extension, loaded unpacked in Brave/Chrome, that houses every browser fix the owner cares about. Each top-level directory is one self-contained feature; `manifest.json` and the root `background.js` wire them together.

## Architecture

- `manifest.json` declares permissions and the static content scripts. It is the authoritative inventory of supported sites.
- `background.js` is the module service worker entry; it only imports each feature's `background.js`.
- `site-overrides/` holds per-site CSS and JS fixes plus their global on/off toggle.
- `allow-interactions/` re-enables selection, copying, and the browser's right-click menu on sites the user opts into.

### site-overrides

- `sites/<hostname>/` contains `styles.css` and/or `fix.js`, each loaded through a `content_scripts` entry in `manifest.json` together with `site-overrides/toggle.js`.
- The saved `enabled` flag in `chrome.storage.local` is the single source of truth. A toolbar click flips it; the badge (`OFF`), `toggle.js`, and any `fix.js` all follow it through `storage.onChanged`.
- `toggle.js` adds `chrome-hacks-off` to `<html>` when disabled, so every selector in a site's `styles.css` is prefixed with `html:not(.chrome-hacks-off)`.

### allow-interactions

- Controlled from the toolbar icon's right-click menu: **Allow interactions on this site** and **Stop allowing interactions on this site**. Both are idempotent and reload the tab.
- Each allowed site is a dynamically registered content script whose id is the hostname. The registry (`chrome.scripting.getRegisteredContentScripts`) is the only state.
- `content.js` runs at `document_start` with capture-phase `window` listeners that stop propagation of `copy`, `selectstart`, and `contextmenu`, so page handlers never cancel them. `cut` and `paste` are left alone because editors depend on them.
- The background inserts `content.css` as a `USER`-origin stylesheet, which outranks every page rule including inline and more specific `!important` ones. Its selector is scoped to the `data-allow-interactions` marker that `content.js` sets, because Chromium resolves the injection target to a frame, and a late injection can land on whatever page that frame has navigated to.

## Invariants

- All content scripts on a page share one top-level scope. A `fix.js` must not reuse a top-level name from `toggle.js` or another script; a collision makes the later script fail with `Identifier '…' has already been declared`.
- No `web_accessible_resources`. Without them, pages cannot probe for the extension by ID; its only observable traces are its effects on sites where it runs.
- Menu handlers act only on `http(s)` tabs; other tabs (blank, `file://`, `chrome://`) are ignored.
- `storage` is used only by site-overrides (`enabled`).

## Extending

- New site: create `site-overrides/sites/<hostname>/`, prefix its CSS selectors with `html:not(.chrome-hacks-off)`, and add a `content_scripts` entry listing its CSS and `["site-overrides/toggle.js", …its fix.js]` at `document_start`.
- New feature: create `<feature>/` with its content scripts; add a `content_scripts` entry in `manifest.json` and/or import its `background.js` from the root `background.js`.

## Testing

- Chrome 137+ ignores `--load-extension`; Brave does too. Load the unpacked extension through the DevTools protocol instead: `puppeteer-core` with `pipe: true, enableExtensions: true` and `browser.installExtension(path)` against `/Applications/Google Chrome.app`, using a throwaway `userDataDir`.
- The service worker target appears before extension APIs are bound; poll until `typeof chrome === 'object'` before evaluating in it. `onInstalled` (menu creation) also needs a moment after install.
- The toolbar icon and its context menu are browser UI that DevTools cannot drive. Tests change the same state the handlers change (the `enabled` flag, or registering the same content script) and verify the page effects.
- Extensions installed via DevTools do not survive a browser restart, and `chrome.runtime.reload()` does not bring them back; reinstalling from the same path reuses the same ID and storage.
- Claude in Chrome cannot load unpacked extensions or click the toolbar, so it is not useful for end-to-end tests here.

## Gotchas

- An unpacked extension's ID is a hash of its directory path, so moving the checkout changes the ID and loses its storage and registered scripts.
- Whether registered content scripts survive reloading the unpacked extension in `brave://extensions` is unverified.
