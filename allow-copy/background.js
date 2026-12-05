// Allow copy is opt-in per hostname via a checkbox in the toolbar icon's right-click menu.
// Each enabled host is a dynamically registered content script whose id is the hostname;
// Chrome persists registered scripts across browser restarts, so the registry is the only state.

const MENU_ID = 'allow-copy';

const hostOf = (tab) => new URL(tab.url).hostname;

const isEnabled = async (host) =>
  (await chrome.scripting.getRegisteredContentScripts({ ids: [host] })).length > 0;

const register = (host) =>
  chrome.scripting.registerContentScripts([
    {
      id: host,
      matches: [`*://${host}/*`],
      css: ['allow-copy/content.css'],
      js: ['allow-copy/content.js'],
      runAt: 'document_start',
      allFrames: true,
    },
  ]);

const unregister = (host) => chrome.scripting.unregisterContentScripts({ ids: [host] });

const toggles = { true: unregister, false: register };

// Browser-internal pages (chrome://, new tab) expose no URL to the extension and take no content scripts.
const isWebPage = (tab) => /^https?:/.test(tab.url ?? '');

const syncMenu = async (tab) =>
  chrome.contextMenus.update(MENU_ID, { checked: await isEnabled(hostOf(tab)) });

const syncMenuForWebPage = (tab) => isWebPage(tab) && syncMenu(tab);

chrome.runtime.onInstalled.addListener(() =>
  chrome.contextMenus.create({
    id: MENU_ID,
    title: 'Allow copy on this site',
    type: 'checkbox',
    contexts: ['action'],
  }),
);

// Toggling reloads the tab so the content script is applied or removed from a fresh page.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const host = hostOf(tab);
  await toggles[await isEnabled(host)](host);
  chrome.tabs.reload(tab.id);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => tab.active && syncMenuForWebPage(tab));
chrome.tabs.onActivated.addListener(async ({ tabId }) => syncMenuForWebPage(await chrome.tabs.get(tabId)));
