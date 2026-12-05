// Each allowed site is a saved `allow-interactions:<hostname>` key, which the content script checks on every page.
// Both menu items are idempotent, so the menu carries no state of its own.

const keyFor = (tab) => `allow-interactions:${new URL(tab.url).hostname}`;

const actions = {
  'allow-interactions': (tab) => chrome.storage.local.set({ [keyFor(tab)]: true }),
  'stop-allow-interactions': (tab) => chrome.storage.local.remove(keyFor(tab)),
};

chrome.runtime.onInstalled.addListener(() => {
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
});

// Reloading applies or removes the overrides on a fresh page.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  await actions[info.menuItemId](tab);
  chrome.tabs.reload(tab.id);
});
