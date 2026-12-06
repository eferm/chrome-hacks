// Clicking the toolbar icon toggles interactions for the current tab's site. Each allowed site is a
// registered content script whose id is the hostname; Chrome persists registered scripts across
// browser restarts, so the registry is the only state. Every tab on an allowed site shows a green ON badge.

const scriptFor = (host) => ({
  id: host,
  matches: [`*://${host}/*`],
  js: ['allow-interactions/content.js'],
  runAt: 'document_start',
  allFrames: true,
});

// Only http(s) pages have a hostname to register; other tabs (file://, chrome://, new tab) are ignored.
const hostOf = (tab) => (/^https?:\/\//.test(tab.url ?? '') ? new URL(tab.url).hostname : null);

const allowedHosts = async () => (await chrome.scripting.getRegisteredContentScripts()).map((script) => script.id);

const isAllowed = async (host) => (await allowedHosts()).includes(host);

const badges = {
  true: { text: 'ON', title: (host) => `Interactions allowed on ${host} (click to stop)` },
  false: { text: '', title: (host) => `Click to allow interactions on ${host}` },
};

const showBadge = async (tab) => {
  const host = hostOf(tab);
  const badge = badges[host !== null && (await isAllowed(host))];
  chrome.action.setBadgeText({ tabId: tab.id, text: badge.text });
  chrome.action.setTitle({ tabId: tab.id, title: host ? badge.title(host) : 'Chrome Hacks' });
};

// Runs in a frame and makes its marker match the registry for that frame's own host. content.css is
// requested only when the marker first appears, since an inserted stylesheet stays and is inert unmarked.
const syncMarker = (hosts) => {
  const wasAllowed = document.documentElement.hasAttribute('data-allow-interactions');
  const isAllowed = hosts.includes(location.hostname);
  const isNewlyAllowed = isAllowed && !wasAllowed;
  document.documentElement.toggleAttribute('data-allow-interactions', isAllowed);
  if (isNewlyAllowed) {
    chrome.runtime.sendMessage('insert-css');
  }
};

// Each tab settles independently, since tabs such as the Web Store or error pages reject script injection.
const injectIntoWebTabs = async (injection) => {
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  await Promise.allSettled(
    tabs.map((tab) => chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, ...injection })),
  );
};

// Open documents change in place: listeners.js and content.css follow the marker.
const syncOpenTabs = async () => injectIntoWebTabs({ func: syncMarker, args: [await allowedHosts()] });

const toggles = {
  allow: (host) => chrome.scripting.registerContentScripts([scriptFor(host)]),
  stop: (host) => chrome.scripting.unregisterContentScripts({ ids: [host] }),
};

chrome.action.onClicked.addListener(async (tab) => {
  const host = hostOf(tab);
  const isWebPage = host !== null;
  if (isWebPage) {
    await toggles[(await isAllowed(host)) ? 'stop' : 'allow'](host);
    await syncOpenTabs();
    (await chrome.tabs.query({})).forEach(showBadge);
  }
});

// Chrome clears tab-specific badges on navigation, so each tab update reapplies its badge.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => showBadge(tab));

chrome.runtime.onStartup.addListener(async () => (await chrome.tabs.query({})).forEach(showBadge));

// Chrome injects static content scripts only into pages loaded after installation, so tabs that are
// already open get listeners.js here. Window capture listeners those pages added earlier still run
// first, until the page reloads.
chrome.runtime.onInstalled.addListener(async () => {
  await injectIntoWebTabs({ files: ['allow-interactions/listeners.js'] });
  await syncOpenTabs();
  (await chrome.tabs.query({})).forEach(showBadge);
});

chrome.action.setBadgeBackgroundColor({ color: '#1a7f37' });
chrome.action.setBadgeTextColor({ color: '#ffffff' });

// A user-origin stylesheet outranks every page style, including more specific and inline !important rules.
// Its rule only matches marked documents, so an injection that lands after the frame has navigated to
// another page has no effect there. A page restored from the back-forward cache asks for a sync, since
// it kept the marker it had when it was left.
const messages = {
  'insert-css': (sender) =>
    chrome.scripting.insertCSS({
      target: { tabId: sender.tab.id, documentIds: [sender.documentId] },
      files: ['allow-interactions/content.css'],
      origin: 'USER',
    }),
  sync: async (sender) =>
    chrome.scripting.executeScript({
      target: { tabId: sender.tab.id, documentIds: [sender.documentId] },
      func: syncMarker,
      args: [await allowedHosts()],
    }),
};

chrome.runtime.onMessage.addListener((message, sender) => {
  messages[message](sender);
});
