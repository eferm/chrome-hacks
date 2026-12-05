// Registered only on allowed sites. The marker activates listeners.js and content.css for this document.
// The background inserts content.css as a user stylesheet, which a content script cannot do itself.

document.documentElement.setAttribute('data-allow-interactions', '');
chrome.runtime.sendMessage('insert-css');
