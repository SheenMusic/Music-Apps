/* Entrance for .glass cards and .glass-rise blocks (site-glass.css): each rises once, when it scrolls into view.
   Without this script the cards are simply there. */
(() => {
  'use strict';
  document.addEventListener('touchstart', () => {}, {passive:true});   // iPhone: lets buttons show their pressed look.
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.classList.remove('is-waiting');
      observer.unobserve(target);
    }
  }, {rootMargin:'0px 0px -6% 0px'});
  for (const card of document.querySelectorAll('.glass, .glass-rise')) {
    [...card.children].forEach((row, index) => row.style.setProperty('--row', Math.min(index, 8)));
    card.classList.add('is-waiting');
    observer.observe(card);
  }
})();
