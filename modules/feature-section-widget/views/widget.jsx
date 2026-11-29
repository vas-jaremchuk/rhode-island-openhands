// Facility (collage) and Education (partners) — reference/spec/02-design-system.md
// node map rows 2 and 5, reference/spec/04-frontend.md §Section layouts and
// reference/spec/03-backend.md §6 (`feature-section-widget`).
import {
  Button, Carousel, Picture, SectionHeading, VideoEmbed
} from '../../../views/components/ui.jsx';

// §Components `image-collage` (node 2279:179): five slots in a 1324 × 599 box,
// in the order the seed stores them. The centre photo leads the mobile
// carousel, as in reference/screens/facility@375.png.
const COLLAGE_WIDTH = 1324;
const COLLAGE_HEIGHT = 599;
const COLLAGE_SLOTS = [
  {
    name: 'centre',
    x: 307,
    y: 0,
    width: 647,
    height: 599
  },
  {
    name: 'top-right',
    x: 1015,
    y: 25,
    width: 309,
    height: 309
  },
  {
    name: 'bottom-right',
    x: 1042,
    y: 370,
    width: 199,
    height: 199
  },
  {
    name: 'bottom-left',
    x: 0,
    y: 327,
    width: 242,
    height: 242
  },
  {
    name: 'top-left',
    x: 80,
    y: 85,
    width: 194,
    height: 194
  }
];

function percent(value, total) {
  return `${(value / total) * 100}%`;
}

function Collage({
  apos, name, images
}) {
  return (
    <div className={`s-${name}__collage`}>
      {COLLAGE_SLOTS.map((slot, index) => {
        const image = images[index];
        if (!image) {
          return null;
        }
        return (
          <div
            className={`s-${name}__collage-slot s-${name}__collage-slot--${slot.name}`}
            style={`--slot-x: ${percent(slot.x, COLLAGE_WIDTH)}; --slot-y: ${percent(slot.y, COLLAGE_HEIGHT)}; --slot-width: ${percent(slot.width, COLLAGE_WIDTH)}; --slot-height: ${percent(slot.height, COLLAGE_HEIGHT)}`}
          >
            <Picture apos={apos} image={image} sizes='(min-width: 1200px) 647px, 50vw' />
          </div>
        );
      })}
    </div>
  );
}

function CollageCarousel({
  apos, name, images, label
}) {
  return (
    <div className={`s-${name}__carousel`}>
      <Carousel apos={apos} label={label} variant='mobile-only'>
        {images.map((image) => (
          <div className={`s-${name}__slide`}>
            <Picture apos={apos} image={image} sizes='333px' />
          </div>
        ))}
      </Carousel>
    </div>
  );
}

export default function ({ widget }, { apos }) {
  const variant = widget.variant === 'partners' ? 'partners' : 'collage';
  // The shared widget renders two named sections: Facility (`collage`) and
  // Education (`partners`) — reference/spec/02-design-system.md node map.
  const name = variant === 'partners' ? 'education' : 'facility';
  const title = widget.title?.trim();
  const headingId = `s-${name}-heading-${widget._id || 'default'}`;
  const hasHeading = Boolean(widget.eyebrow || title);
  const images = widget._collageImages || [];
  const showCollage = variant === 'collage' && images.length > 0;
  const hasCta = Boolean(widget.cta?.label?.trim() && widget.cta?.url?.trim());
  const afterLead = widget.ctaPosition === 'afterLead';
  const cta = (
    <Button
      apos={apos}
      cta={widget.cta}
      arrow={widget.cta?.showArrow !== false}
    />
  );

  return (
    <section
      className={`s-${name} s-${name}--${variant} section`}
      id={widget.anchor || undefined}
      data-feature-section=''
      aria-labelledby={hasHeading ? headingId : undefined}
    >
      <div className='container'>
        <SectionHeading
          id={headingId}
          eyebrow={widget.eyebrow}
          title={widget.title}
          level={widget.headingLevel}
          align={widget.align}
        />
        {widget.lead
          ? <p className={`s-${name}__lead t-lead`}>{widget.lead}</p>
          : null}
        {afterLead && hasCta
          ? <div className={`s-${name}__cta`}>{cta}</div>
          : null}
        {widget.video
          ? (
            <div className={`s-${name}__video`}>
              <VideoEmbed
                apos={apos}
                video={widget.video}
                priority={variant === 'collage'}
              />
            </div>
          )
          : null}
      </div>
      {showCollage
        ? <Collage apos={apos} name={name} images={images} />
        : null}
      {showCollage
        ? <CollageCarousel apos={apos} name={name} images={images} label={title} />
        : null}
      {!afterLead && hasCta
        ? <div className={`s-${name}__cta`}>{cta}</div>
        : null}
    </section>
  );
}
