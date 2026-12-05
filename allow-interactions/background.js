// Allowed sites are saved as `allow-interactions:<hostname>` keys. The registered content scripts are
// derived from those keys, one per host, so the content script runs at document_start only on allowed
// sites with no lookup of its own. Both menu items are idempotent, so the menu carries no state.

const PREFIX = 'allow-interactions:';

const keyFor = (tab) => PREFIX + new URL(tab.url).hostname;

const actions = {
  'allow-interactions': (tab) => chrome.storage.local.set({ [keyFor(tab)]: true }),
  'stop-allow-interactions': (tab) => chrome.storage.local.remove(keyFor(tab)),
};

const scriptFor = (host) => ({
  id: host,
  matches: [`*://${host}/*`],
  js: ['allow-interactions/content.js'],
  runAt: 'document_start',
  allFrames: true,
});

const allowedHosts = async () =>
  Object.keys(await chrome.storage.local.get())
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => key.slice(PREFIX.length));

// Replaces the whole set of registered scripts with the one derived from storage.
const syncContentScripts = async () => {
  await chrome.scripting.unregisterContentScripts();
  await chrome.scripting.registerContentScripts((await allowedHosts()).map(scriptFor));
};

chrome.runtime.onInstalled.addListener(async () => {
  chrome.contextMenus.create({
    id: 'allow-interactions',
    title: 'Allow interactions on this site',
    contexts: ['action'],
  });
  chrome.contextMenus.create({
    id: 'stop-allow-interactions',
    title: 'Stop allowing interactions on this site',
    contexts: ['action'],
  });
  await syncContentScripts();
});

// Reloading applies or removes the overrides on a fresh page.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  await actions[info.menuItemId](tab);
  await syncContentScripts();
  chrome.tabs.reload(tab.id);
});

// A user-origin stylesheet outranks every page style, including more specific and inline !important rules.
chrome.runtime.onMessage.addListener((message, sender) => {
  chrome.scripting.insertCSS({
    target: { tabId: sender.tab.id, frameIds: [sender.frameId] },
    files: ['allow-interactions/content.css'],
    origin: 'USER',
  });
});
