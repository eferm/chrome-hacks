// Site CSS is scoped to html:not(.chrome-hacks-off), so this class switches all overrides off.

const setOverridesClass = (enabled) => document.documentElement.classList.toggle('chrome-hacks-off', !enabled);

chrome.storage.local.get({ enabled: true }).then(({ enabled }) => setOverridesClass(enabled));

chrome.storage.onChanged.addListener((changes) => {
  const isToggle = 'enabled' in changes;
  if (isToggle) {
    setOverridesClass(changes.enabled.newValue);
  }
});
