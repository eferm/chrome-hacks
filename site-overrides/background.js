// The saved `enabled` flag is the single source of truth: a click flips it, and the badge follows it.

const isEnabled = async () => (await chrome.storage.local.get({ enabled: true })).enabled;

const showBadge = (enabled) => chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });

chrome.action.onClicked.addListener(async () => chrome.storage.local.set({ enabled: !(await isEnabled()) }));

chrome.storage.onChanged.addListener((changes) => {
  const isToggle = 'enabled' in changes;
  if (isToggle) {
    showBadge(changes.enabled.newValue);
  }
});

chrome.action.setBadgeBackgroundColor({ color: '#888888' });
isEnabled().then(showBadge);
