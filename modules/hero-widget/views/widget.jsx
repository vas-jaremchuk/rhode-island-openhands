// Hero — reference/spec/02-design-system.md node map row 1 (hero part),
// reference/spec/04-frontend.md §Section layouts (Hero) and
// reference/spec/03-backend.md §6 (`hero-widget`).
//
// Full-bleed photo, the --g-brand gradient at the field's opacity and the
// centred 100-year lock-up: 411 px wide in the 617 px desktop frame
// (2279:190 / 2279:192), 203 px in the 226 px mobile frame below the 50 px bar
// (2161:253 / 2161:254).
import { Picture } from '../../../views/components/ui.jsx';

// §Layout: the `lg` breakpoint, where the desktop lock-up starts. A `media`
// attribute cannot read the Sass variable or the `--bp-lg` custom property.
const DESKTOP_MEDIA = '(min-width: 1200px)';

// Mirrors the field's `def` (modules/hero-widget/index.js) so a page always has
// its single h1 even when an editor empties the field.
const DEFAULT_HEADING = 'Organogenesis in Rhode Island';
const DEFAULT_OPACITY = 70;

function imageUrl(apos, image) {
  return image?.attachment
    ? apos.attachment.url(image.attachment, { size: 'full' })
    : null;
}

export default function ({ widget }, { apos }) {
  const background = widget._background?.[0];
  const lockup = widget._lockup?.[0];
  const lockupMobile = widget._lockupMobile?.[0];
  const desktopUrl = imageUrl(apos, lockup);
  const mobileUrl = imageUrl(apos, lockupMobile);
  // One `<img>` for both designs: the mobile export is its `src`, the desktop
  // export the `source` from `lg`; without a mobile export the desktop artwork
  // scales down.
  const srcImage = mobileUrl ? lockupMobile : lockup;
  const src = mobileUrl || desktopUrl;
  const opacity = Number.isFinite(widget.backgroundOpacity)
    ? Math.min(100, Math.max(0, widget.backgroundOpacity))
    : DEFAULT_OPACITY;
  const heading = widget.srHeading?.trim() || DEFAULT_HEADING;
  const headingId = `s-hero-heading-${widget._id || 'default'}`;

  return (
    <section
      className='s-hero'
      id={widget.anchor || undefined}
      aria-labelledby={headingId}
    >
      {background
        ? (
          <div className='s-hero__media' aria-hidden='true'>
            <Picture apos={apos} image={background} sizes='100vw' priority />
          </div>
        )
        : null}
      <div
        className='s-hero__gradient'
        style={`opacity: ${opacity / 100}`}
        aria-hidden='true'
      />
      <h1 className='u-visually-hidden' id={headingId}>{heading}</h1>
      {src
        ? (
          <div className='s-hero__lockup'>
            <picture>
              {desktopUrl && mobileUrl
                ? <source media={DESKTOP_MEDIA} srcset={desktopUrl} />
                : null}
              <img
                className='s-hero__lockup-img'
                src={src}
                alt={srcImage?.alt || ''}
                width={apos.attachment.getWidth(srcImage.attachment)}
                height={apos.attachment.getHeight(srcImage.attachment)}
              />
            </picture>
          </div>
        )
        : null}
    </section>
  );
}
