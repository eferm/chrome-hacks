// Runs in every frame at document_start, before any page script, so these capture-phase window
// listeners run before every page handler. They act only while the document carries the
// data-allow-interactions marker, so allowing or stopping a site takes effect on open pages in place.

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
