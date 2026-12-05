// Registered only on allowed sites. Runs at document_start, before any page script, so these
// capture-phase window listeners run first and keep page handlers from cancelling selection,
// copying, and the browser's right-click menu.

['copy', 'selectstart', 'contextmenu'].forEach((type) =>
  window.addEventListener(type, (event) => event.stopImmediatePropagation(), true),
);

// The background inserts content.css as a user stylesheet, which a content script cannot do itself.
chrome.runtime.sendMessage('insert-css');
