// About — reference/spec/02-design-system.md node map row 8,
// reference/spec/04-frontend.md §Section layouts (About) and
// reference/spec/03-backend.md §6 (`about-widget`).
//
// The `--g-navy` gradient with the decorative logo mark behind a centred
// heading, body and yellow-outline button. The eyebrow and title share the one
// heading element, as the design system's "eyebrow + title on one line" and
// reference/screens/about@1440.png show.
import {
  Button, Picture, SectionHeading
} from '../../../views/components/ui.jsx';

export default function ({ widget }, { apos }) {
  const watermark = widget._watermark?.[0];
  const headingId = `s-about-heading-${widget._id || 'default'}`;
  const hasHeading = Boolean(widget.eyebrow || widget.title);
  const hasCta = Boolean(widget.cta?.label?.trim() && widget.cta?.url?.trim());

  return (
    <section
      className='s-about section'
      id={widget.anchor || undefined}
      data-about=''
      aria-labelledby={hasHeading ? headingId : undefined}
    >
      {/* Decorative: the mark sits behind the text and carries no alt text
          (reference/spec/04-frontend.md §Templates). */}
      {watermark
        ? (
          <div className='s-about__watermark' aria-hidden='true'>
            <Picture apos={apos} image={watermark} sizes='314px' alt='' />
          </div>
        )
        : null}
      <div className='container s-about__content'>
        <SectionHeading
          id={headingId}
          eyebrow={widget.eyebrow}
          title={widget.title}
          level={widget.headingLevel}
          align={widget.align}
          tone='white'
          size='l-wide'
        />
        {widget.body
          ? <p className='s-about__body t-lead-careers'>{widget.body}</p>
          : null}
        {hasCta
          ? (
            <div className='s-about__cta'>
              <Button
                apos={apos}
                cta={widget.cta}
                variant='outline-yellow'
                arrow={widget.cta?.showArrow !== false}
              />
            </div>
          )
          : null}
      </div>
    </section>
  );
}
