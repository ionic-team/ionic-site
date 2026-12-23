//
// Scroll-triggered reveal animations.
//
// Adds `.reveal` to eligible elements and `.is-visible` once they enter the
// viewport. Elements are only hidden after JS runs, so content remains fully
// visible if scripts fail or IntersectionObserver is unsupported.
//
// Auto-targets every <section> plus anything with a `data-reveal` attribute.
// Opt out per element with `data-reveal="off"` or `data-reveal="fade"`
// (fade without movement). Directional variants: data-reveal="left|right|down".
//
(function () {
  'use strict';

  var doc = document;

  if (!('IntersectionObserver' in window)) { return; }
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }

  var SELECTOR = 'section, [data-reveal]';
  var IGNORE = 'header, nav, footer, script, style, noscript, template, svg, iframe, object, embed, .modal, .modal-backdrop, .pre-header, .pre-footer, [data-reveal="off"]';
  var STAGGER_STEP = 70;
  var STAGGER_MAX = 6;
  var VARIANTS = ['fade', 'left', 'right', 'down'];

  function isIgnorable(el) {
    return el.closest ? !!el.closest(IGNORE) : false;
  }

  function collect() {
    var nodes = doc.querySelectorAll(SELECTOR);
    var targets = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (targets.indexOf(el) !== -1) { continue; }
      if (isIgnorable(el)) { continue; }
      // skip nested sections (the outer section already animates as one block)
      if (el.tagName === 'SECTION' && el.parentElement && el.parentElement.closest('section')) { continue; }
      // skip elements that are not rendered (hidden tabs, collapsed content)
      if (el.getClientRects().length === 0) { continue; }
      targets.push(el);
    }
    return targets;
  }

  var observed = [];
  var io = null;

  function getObserver() {
    if (io) { return io; }
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
    return io;
  }

  function observeAll() {
    var targets = collect();
    var pending = [];
    // keyed by parentNode — a plain object would stringify every key to
    // "[object HTML...Element]" and collapse all parents into one counter
    var siblingCount = new Map();

    targets.forEach(function (el) {
      if (observed.indexOf(el) !== -1 || el.classList.contains('reveal')) { return; }

      var parent = el.parentNode;
      var idx = siblingCount.get(parent) || 0;
      siblingCount.set(parent, idx + 1);

      var variant = el.getAttribute('data-reveal');
      el.classList.add('reveal');
      if (variant && VARIANTS.indexOf(variant) !== -1) {
        el.classList.add('reveal--' + variant);
      }
      if (idx > 0 && idx <= STAGGER_MAX) {
        el.style.setProperty('--reveal-delay', (idx * STAGGER_STEP) + 'ms');
      }

      pending.push(el);
    });

    if (!pending.length) { return; }

    var observer = getObserver();
    pending.forEach(function (el) {
      observed.push(el);
      observer.observe(el);
    });
  }

  function init() {
    observeAll();
    // re-scan once everything (stencil components, tabs, accordions) has settled
    window.addEventListener('load', observeAll);
    // catch content revealed by tabs/accordions/click handlers
    var lastScan = 0;
    doc.addEventListener('click', function () {
      var now = Date.now();
      if (now - lastScan > 300) {
        lastScan = now;
        setTimeout(observeAll, 350);
      }
    });
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
