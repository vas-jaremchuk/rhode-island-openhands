// Scroll-snap carousel — reference/spec/04-frontend.md §JavaScript `carousel.js`
// and reference/spec/02-design-system.md §Components `carousel-controls`.
//
// The track scrolls natively (`overflow-x: auto; scroll-snap-type: x mandatory`
// in `_components.scss`), so the slides stay reachable with JavaScript off. This
// module adds only the enhanced parts: the previous/next buttons, their
// disabled states at the ends, and the progress thumb (width = visible ÷ total,
// position = scroll). Widget players run again after every edit, so
// `initCarousel` is idempotent.

const TRACK = '[data-carousel-track]';
const SLIDE = '[data-carousel-slide]';
const PREVIOUS = '[data-carousel-prev]';
const NEXT = '[data-carousel-next]';
const PROGRESS = '[data-carousel-progress]';

// Elements already enhanced, so a second player run cannot bind the listeners
// twice.
const initialised = new WeakSet();

// Each slide's offset inside the track's scrollable content.
function slideOffsets(track, slides) {
  const trackLeft = track.getBoundingClientRect().left;
  const scrolled = track.scrollLeft;
  return slides.map((slide) => slide.getBoundingClientRect().left - trackLeft + scrolled);
}

export function initCarousel(el) {
  if (!el || initialised.has(el)) {
    return;
  }
  initialised.add(el);

  const track = el.querySelector(TRACK);
  const previous = el.querySelector(PREVIOUS);
  const next = el.querySelector(NEXT);
  const thumb = el.querySelector(PROGRESS);
  if (!track || !previous || !next) {
    return;
  }
  const slides = [ ...track.querySelectorAll(SLIDE) ];
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);

  function update() {
    const max = maxScroll();
    previous.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft >= max - 1;
    if (!thumb) {
      return;
    }
    const visible = track.clientWidth;
    const total = track.scrollWidth;
    if (!total) {
      return;
    }
    // §Components: thumb width = visible ÷ total, and its position follows the
    // scroll so at the end its right edge meets the end of the track.
    thumb.style.inlineSize = `${(visible / total) * 100}%`;
    thumb.style.insetInlineStart = `${(track.scrollLeft / total) * 100}%`;
  }

  function scrollTo(left) {
    track.scrollTo({
      left: Math.min(left, maxScroll()),
      // §Accessibility: no smooth scroll (or any animation) when the visitor
      // asks for reduced motion.
      behavior: reducedMotion?.matches ? 'auto' : 'smooth'
    });
  }

  // One slide per activation: the next slide whose edge is still to the right
  // of the current position, or the previous one to the left.
  function step(direction) {
    const offsets = slideOffsets(track, slides);
    const current = track.scrollLeft;
    const target = direction > 0
      ? offsets.find((offset) => offset > current + 1)
      : [ ...offsets ].reverse().find((offset) => offset < current - 1);
    if (target !== undefined) {
      scrollTo(target);
    }
  }

  let frame = 0;
  function onScroll() {
    if (frame) {
      return;
    }
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  }

  next.addEventListener('click', () => step(1));
  previous.addEventListener('click', () => step(-1));
  track.addEventListener('scroll', onScroll, { passive: true });
  // The visible ÷ total ratio changes with the viewport; a resize observer
  // also covers the editor adding or changing slides.
  if (typeof window.ResizeObserver === 'function') {
    const observer = new window.ResizeObserver(update);
    observer.observe(track);
    slides.forEach((slide) => observer.observe(slide));
  }

  update();
}
