// Shared UI components — reference/spec/02-design-system.md §Components and
// reference/spec/04-frontend.md §Templates.
//
// These are plain functions, not templates: JSX here is server-side only and
// there is no reconciler. A component that needs `apos` or `__t` receives it as
// an explicit prop (AGENTS.md, "Nunjucks → JSX Gotchas"). Widgets import the
// named exports:
//
//   import { Button, SectionHeading } from '../../views/components/ui.jsx';

// The icon sprite is the only copy of every icon (Q-2). `apos.asset.url`
// points at the release directory in production and the dev namespace in
// development, so the `<use>` reference survives both.
export function Icon({
  name, label, apos
}) {
  return (
    <svg
      className='c-icon'
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : 'true'}
      focusable='false'
    >
      <use href={`${apos.asset.url('/modules/asset/icons.svg')}#${name}`} />
    </svg>
  );
}

// §Components: one heading element with the eyebrow and title as two spans,
// centred or left, blue or white. `level` is the schema's `headingLevel`
// (h2 by default; h3 inside another section). `size` is the title style from
// §Typography: `xl` (62 px, Facility / Education / News), `l` (46 px, Impact /
// Community / Careers) or `l-wide` (46 / 48, About / Contact).
const TITLE_CLASSES = {
  l: 't-title-l',
  'l-wide': 't-title-l-wide'
};

export function SectionHeading({
  eyebrow, title, level = 'h2', align = 'center', tone = 'blue', size = 'xl', id
}) {
  if (!eyebrow && !title) {
    return null;
  }
  // The `headingLevel` select only offers h2 and h3; anything else falls back
  // to h2 so a bad value cannot produce an arbitrary tag.
  const Heading = level === 'h3' ? 'h3' : 'h2';
  const alignClass = align === 'left' ? 'left' : 'center';
  const toneClass = tone === 'white' ? 'white' : 'blue';
  const titleClass = TITLE_CLASSES[size] || 't-title-xl';
  return (
    <Heading id={id} className={`c-section-heading c-section-heading--${alignClass} c-section-heading--${toneClass}`}>
      {eyebrow && <span className='c-section-heading__eyebrow t-eyebrow'>{eyebrow}</span>}
      {title && <span className={`c-section-heading__title ${titleClass}`}>{title}</span>}
    </Heading>
  );
}

// §Components: solid, outline-yellow and outline-white buttons. The label and
// URL come from the `cta()` preset; an empty one renders nothing, so an editor
// can add a widget before filling it in.
const BUTTON_VARIANTS = [ 'solid', 'outline-yellow', 'outline-white' ];

export function Button({
  cta, variant = 'solid', arrow = false, apos
}) {
  const label = cta?.label?.trim();
  const url = cta?.url?.trim();
  if (!label || !url) {
    return null;
  }
  const variantClass = BUTTON_VARIANTS.includes(variant) ? variant : 'solid';
  const newTab = Boolean(cta.newTab);
  return (
    <a
      className={`c-btn c-btn--${variantClass}`}
      href={url}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener noreferrer' : undefined}
    >
      <span className='c-btn__label'>{label}</span>
      {arrow ? <Icon apos={apos} name='arrow-right' /> : null}
    </a>
  );
}

// §Components: the "READ MORE" link under a card. Renders nothing without a
// URL and label. `newTab` is the piece's own field on the news cards
// (reference/spec/03-backend.md §5).
export function LinkMore({
  url, label, newTab = false
}) {
  if (!url || !label) {
    return null;
  }
  return (
    <a
      className='c-link-more'
      href={url}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener noreferrer' : undefined}
    >
      {label}
    </a>
  );
}

// §Components `video-embed` and §Layout (video 1100 × 619 at the desktop
// design, 347 × 198 on mobile, play button 72 / 60): the poster sits under a
// 40% black overlay and a centred play button. `data-video-url` is the oEmbed
// URL from the field; `modules/asset/ui/src/js/video-embed.js` parses the
// provider id from it on click, so the page loads nothing from YouTube or Vimeo
// until then (Q-12). The button's name doubles as the iframe's `title`.
export function VideoEmbed({
  apos, video, priority = false
}) {
  const url = video?.media?.url?.trim();
  const poster = video?._poster?.[0];
  const title = video?.title?.trim();
  if (!url || !poster) {
    return null;
  }
  const label = title ? `Play video: ${title}` : 'Play video';
  return (
    <div
      className='c-video-embed'
      data-video-embed
      data-video-url={url}
      data-video-title={title || undefined}
    >
      <Picture
        apos={apos}
        image={poster}
        sizes='(min-width: 1200px) 1100px, calc(100vw - 28px)'
        priority={priority}
      />
      <button className='c-video-embed__play' type='button' aria-label={label}>
        {/* The play-72/play-60 fixtures as one scalable glyph; the button's
            size from §Components scales it to 60 px on mobile. */}
        <svg
          className='c-video-embed__icon'
          viewBox='0 0 72 72'
          fill='none'
          aria-hidden='true'
          focusable='false'
        >
          <circle cx='36' cy='36' r='34.8615' stroke='currentColor' strokeWidth='2.27702' />
          <path d='M47.0312 35.7097L30.0474 45.5153L30.0474 25.904L47.0312 35.7097Z' fill='currentColor' />
        </svg>
      </button>
    </div>
  );
}

// §Components `carousel-controls` and reference/spec/04-frontend.md
// §JavaScript `carousel.js`: the track is a native horizontal scroller, so the
// slides stay reachable when JavaScript is off; `initCarousel` only drives the
// buttons, the disabled states and the progress thumb. The track is focusable
// (`tabindex="0"`) because a scrollable region needs keyboard access.
// `variant="mobile-only"` is the News and Facility pattern: from `lg` the track
// becomes a plain grid and the controls disappear.
const CAROUSEL_LABELS = {
  previous: 'Previous slide',
  next: 'Next slide'
};

// A rendered JSX element is the array of its own parts (`Raw` markers and
// strings), so a single child has to be wrapped before the map. A list of
// slides is either an array of those arrays, or an array of plain values
// without any element part in it.
function carouselSlides(children) {
  if (children == null || children === false) {
    return [];
  }
  if (!Array.isArray(children)) {
    return [ children ];
  }
  const isRenderedElementPart = (part) => part &&
    typeof part === 'object' &&
    typeof part.html === 'string';
  const singleElement = children.length > 0 &&
    !children.some((part) => Array.isArray(part)) &&
    children.some(isRenderedElementPart);
  const slides = singleElement ? [ children ] : children;
  return slides.filter((slide) => slide != null && slide !== false);
}

export function Carousel({
  apos, label, variant = 'desktop', children
}) {
  const slides = carouselSlides(children);
  if (slides.length === 0) {
    return null;
  }
  const total = slides.length;
  const mobileOnly = variant === 'mobile-only';
  // Without JavaScript the thumb shows one slide's share of the track; the
  // module replaces it with the measured visible ÷ total ratio.
  const defaultThumb = `${Math.round(1000 / total) / 10}%`;
  return (
    <div
      className={`c-carousel${mobileOnly ? ' c-carousel--mobile-only' : ''}`}
      data-carousel={mobileOnly ? 'mobile-only' : 'desktop'}
    >
      <div
        className='c-carousel__track'
        role='region'
        aria-roledescription='carousel'
        aria-label={label}
        tabindex='0'
        data-carousel-track
      >
        {slides.map((slide, index) => (
          <div
            className='c-carousel__slide'
            role='group'
            aria-roledescription='slide'
            aria-label={`${index + 1} of ${total}`}
            data-carousel-slide
          >
            {slide}
          </div>
        ))}
      </div>
      <div className='c-carousel__controls'>
        {/* The progress bar duplicates the track position, so assistive tech
            gets the slides themselves and not a second status. */}
        <div className='c-carousel__progress' aria-hidden='true'>
          <span
            className='c-carousel__progress-thumb'
            style={`inline-size: ${defaultThumb}`}
            data-carousel-progress
          />
        </div>
        <div className='c-carousel__buttons'>
          <button
            className='c-carousel__button c-carousel__button--prev'
            type='button'
            aria-label={CAROUSEL_LABELS.previous}
            data-carousel-prev
            disabled
          >
            <Icon apos={apos} name='chevron-left' />
          </button>
          <button
            className='c-carousel__button c-carousel__button--next'
            type='button'
            aria-label={CAROUSEL_LABELS.next}
            data-carousel-next
          >
            <Icon apos={apos} name='chevron-right' />
          </button>
        </div>
      </div>
    </div>
  );
}

// Images always go through this component: `srcset` from Apostrophe's image
// sizes, `sizes` from the caller, intrinsic width and height to prevent layout
// shift, and `alt` from the image piece (reference/spec/04-frontend.md
// §Templates). `priority` turns off lazy loading and raises the fetch priority
// for the hero and the Facility poster. `alt` overrides the image piece's own
// alt text when the design needs the surrounding content's wording (the
// Education logo strip uses the partner title).
export function Picture({
  apos, image, sizes, priority = false, alt
}) {
  const attachment = image?.attachment;
  if (!attachment) {
    return null;
  }
  return (
    <img
      className='c-picture'
      src={apos.attachment.url(attachment, { size: 'full' })}
      srcset={apos.image.srcset(attachment) || undefined}
      sizes={sizes || undefined}
      width={apos.attachment.getWidth(attachment)}
      height={apos.attachment.getHeight(attachment)}
      alt={alt ?? (image.alt || '')}
      loading={priority ? 'eager' : 'lazy'}
      fetchpriority={priority ? 'high' : undefined}
      decoding={priority ? undefined : 'async'}
    />
  );
}
