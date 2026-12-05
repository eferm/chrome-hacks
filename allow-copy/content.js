// Capture-phase listeners on window registered at document_start run before every page listener,
// so stopping propagation here keeps page handlers from cancelling selection and clipboard actions.
['copy', 'cut', 'paste', 'selectstart'].forEach((type) =>
  window.addEventListener(type, (event) => event.stopImmediatePropagation(), true),
);
