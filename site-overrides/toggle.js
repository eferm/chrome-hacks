// Site CSS is scoped to html:not(.chrome-hacks-off), so this class switches all overrides off.

const apply = (enabled) => document.documentElement.classList.toggle('chrome-hacks-off', !enabled);

chrome.storage.local.get({ enabled: true }).then(({ enabled }) => apply(enabled));

chrome.storage.onChanged.addListener((changes) => {
  const isToggle = 'enabled' in changes;
  if (isToggle) {
    apply(changes.enabled.newValue);
  }
});
