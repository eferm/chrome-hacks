// Allow copy is opt-in per hostname via a checkbox in the toolbar icon's right-click menu.
// Each enabled host is a dynamically registered content script whose id is the hostname;
// Chrome persists registered scripts across browser restarts, so the registry is the only state.

const MENU_ID = 'allow-copy';

const hostOf = (tab) => new URL(tab.url).hostname;

// Browser-internal pages (chrome://, new tab) expose no URL to the extension and take no content scripts.
const isWebPage = (tab) => /^https?:/.test(tab.url ?? '');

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

const toggle = async (host) => {
  if (await isEnabled(host)) {
    await unregister(host);
  } else {
    await register(host);
  }
};

// The menu item is disabled on browser-internal pages, so a click always comes from a web page.
const menuState = async (tab) => {
  if (!isWebPage(tab)) {
    return { enabled: false, checked: false };
  }
  return { enabled: true, checked: await isEnabled(hostOf(tab)) };
};

const syncMenu = async (tab) => chrome.contextMenus.update(MENU_ID, await menuState(tab));

const activeTabIn = async (windowId) => (await chrome.tabs.query({ active: true, windowId }))[0];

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
  await toggle(hostOf(tab));
  chrome.tabs.reload(tab.id);
});

// The menu is shared across tabs and windows, so it is re-synced whenever the focused page changes.
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  await syncMenu(await chrome.tabs.get(tabId));
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  const isFocusedPageLoaded = tab.active && changeInfo.status === 'complete';
  if (isFocusedPageLoaded) {
    await syncMenu(tab);
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  const isBrowserWindow = windowId !== chrome.windows.WINDOW_ID_NONE;
  if (isBrowserWindow) {
    await syncMenu(await activeTabIn(windowId));
  }
});
