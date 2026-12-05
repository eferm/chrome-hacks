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

const isAllowed = async (host) =>
  (await chrome.scripting.getRegisteredContentScripts({ ids: [host] })).length > 0;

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

const showBadgesForHost = async (host) => {
  const tabs = await chrome.tabs.query({ url: [`*://${host}/*`] });
  tabs.forEach(showBadge);
};

// Runs in every frame of an open tab and sets or clears the marker only in documents on the toggled
// host, matching where the registered content.js runs.
const setMarker = (host, allowed) => {
  const isOnHost = location.hostname === host;
  if (isOnHost) {
    document.documentElement.toggleAttribute('data-allow-interactions', allowed);
  }
};

// Open documents change in place: listeners.js and content.css follow the marker. The stylesheet is
// inserted into every frame because its rule is inert in documents without the marker. Each tab
// settles independently, since tabs such as the Web Store or error pages reject script injection.
const applyToOpenTabs = async (host, allowed) => {
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  await Promise.allSettled(
    tabs.map(async (tab) => {
      await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: setMarker, args: [host, allowed] });
      await chrome.scripting.insertCSS({ target: { tabId: tab.id, allFrames: true }, files: ['allow-interactions/content.css'], origin: 'USER' });
    }),
  );
};

const toggles = {
  allow: async (host) => {
    await chrome.scripting.registerContentScripts([scriptFor(host)]);
    await applyToOpenTabs(host, true);
  },
  stop: async (host) => {
    await chrome.scripting.unregisterContentScripts({ ids: [host] });
    await applyToOpenTabs(host, false);
  },
};

chrome.action.onClicked.addListener(async (tab) => {
  const host = hostOf(tab);
  const isWebPage = host !== null;
  if (isWebPage) {
    await toggles[(await isAllowed(host)) ? 'stop' : 'allow'](host);
    await showBadgesForHost(host);
  }
});

// Chrome clears tab-specific badges on navigation, so each tab update reapplies its badge.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => showBadge(tab));

chrome.runtime.onStartup.addListener(async () => (await chrome.tabs.query({})).forEach(showBadge));
chrome.runtime.onInstalled.addListener(async () => (await chrome.tabs.query({})).forEach(showBadge));

chrome.action.setBadgeBackgroundColor({ color: '#1a7f37' });
chrome.action.setBadgeTextColor({ color: '#ffffff' });

// A user-origin stylesheet outranks every page style, including more specific and inline !important rules.
// Its rule only matches documents marked by content.js, so an injection that lands after the frame has
// navigated to another page has no effect there.
chrome.runtime.onMessage.addListener((message, sender) => {
  chrome.scripting.insertCSS({
    target: { tabId: sender.tab.id, documentIds: [sender.documentId] },
    files: ['allow-interactions/content.css'],
    origin: 'USER',
  });
});
