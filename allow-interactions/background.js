// Each allowed site is a registered content script whose id is the hostname. Chrome persists
// registered scripts across browser restarts, so the registry is the only state. Each menu click
// registers or unregisters just that one host, and both actions are idempotent.

const scriptFor = (host) => ({
  id: host,
  matches: [`*://${host}/*`],
  js: ['allow-interactions/content.js'],
  runAt: 'document_start',
  allFrames: true,
});

const isRegistered = async (host) =>
  (await chrome.scripting.getRegisteredContentScripts({ ids: [host] })).length > 0;

const actions = {
  'allow-interactions': async (host) => {
    if (!(await isRegistered(host))) {
      await chrome.scripting.registerContentScripts([scriptFor(host)]);
    }
  },
  'stop-allow-interactions': async (host) => {
    if (await isRegistered(host)) {
      await chrome.scripting.unregisterContentScripts({ ids: [host] });
    }
  },
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'allow-interactions', title: 'Allow interactions on this site', contexts: ['action'] });
  chrome.contextMenus.create({ id: 'stop-allow-interactions', title: 'Stop allowing interactions on this site', contexts: ['action'] });
});

// Only http(s) pages have a hostname to register; other pages (file://, chrome://) are ignored.
// Reloading applies or removes the overrides on a fresh page.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const url = new URL(tab.url);
  const isWebPage = ['http:', 'https:'].includes(url.protocol);
  if (isWebPage) {
    await actions[info.menuItemId](url.hostname);
    chrome.tabs.reload(tab.id);
  }
});

// A user-origin stylesheet outranks every page style, including more specific and inline !important rules.
// Targeting the document id keeps the stylesheet on the page that asked, even if its frame has since navigated.
chrome.runtime.onMessage.addListener((message, sender) => {
  chrome.scripting.insertCSS({
    target: { tabId: sender.tab.id, documentIds: [sender.documentId] },
    files: ['allow-interactions/content.css'],
    origin: 'USER',
  });
});
