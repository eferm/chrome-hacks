// Runs on every page and re-enables selection, copying, and the browser's right-click menu
// when the page's site is saved as allowed.

const key = `allow-interactions:${location.hostname}`;

const css = '* { -webkit-user-select: text !important; user-select: text !important; }';

// Capture-phase listeners on window run before page listeners on document and elements,
// so stopping propagation here keeps page handlers from cancelling these actions.
const allowInteractions = () => {
  ['copy', 'cut', 'paste', 'selectstart', 'contextmenu'].forEach((type) =>
    window.addEventListener(type, (event) => event.stopImmediatePropagation(), true),
  );
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  document.adoptedStyleSheets.push(sheet);
};

chrome.storage.local.get(key).then((items) => {
  const isAllowed = key in items;
  if (isAllowed) {
    allowInteractions();
  }
});
