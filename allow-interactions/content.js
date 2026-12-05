// Runs at document_start on allowed sites, before any page script, and is injected into an open page
// when its site is allowed. The capture-phase window listeners run before page handlers and keep them
// from cancelling selection, copying, and the browser's right-click menu, while the marker is set.
// Stopping removes the marker, which turns both the listeners and content.css off in place.
// Injecting again into the same page adds a second set of listeners, which the first set shadows.

['copy', 'selectstart', 'contextmenu'].forEach((type) =>
  window.addEventListener(
    type,
    (event) => {
      const isAllowed = document.documentElement.hasAttribute('data-allow-interactions');
      if (isAllowed) {
        event.stopImmediatePropagation();
      }
    },
    true,
  ),
);

// The background inserts content.css as a user stylesheet, which a content script cannot do itself.
document.documentElement.setAttribute('data-allow-interactions', '');
chrome.runtime.sendMessage('insert-css');
