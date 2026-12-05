// Compress HN's indent spacer images (<img width="40*depth">) so deep threads
// fit inside our 65ch wrapper instead of overflowing and getting clipped by
// `body > center { overflow: hidden }`.
//
// Also pin the enclosing td.ind width inline: without this, the browser gives
// empty (depth-0) cells a small minimum width, making the first step of the
// indent ladder ~3px shorter than the rest.

const SCALE = 0.4;

const scaleIndent = (img) => {
  const scaled = Math.round(parseInt(img.getAttribute('width'), 10) * SCALE);
  img.setAttribute('width', scaled);
  img.closest('.ind').style.setProperty('width', `${scaled}px`, 'important');
};

document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('.ind img[width]').forEach(scaleIndent));
