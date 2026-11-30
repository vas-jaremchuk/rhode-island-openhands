// Careers — reference/spec/02-design-system.md node map row 7,
// reference/spec/04-frontend.md §Section layouts (Careers) and
// reference/spec/03-backend.md §6 (`careers-widget`).
//
// Two columns: the 422 px text column (heading, body, button) and the 535²
// image. `imagePosition` swaps the sides at `lg`; below it the section stacks
// heading, body, image, button (reference/screens/careers@375.png).
import {
  Button, Picture, SectionHeading
} from '../../../views/components/ui.jsx';

export default function ({ widget }, { apos }) {
  const image = widget._image?.[0];
  const title = widget.title?.trim();
  const headingId = `s-careers-heading-${widget._id || 'default'}`;
  const hasHeading = Boolean(widget.eyebrow || title);
  const hasCta = Boolean(widget.cta?.label?.trim() && widget.cta?.url?.trim());
  const imageLeft = widget.imagePosition === 'left';

  return (
    <section
      className={`s-careers${imageLeft ? ' s-careers--image-left' : ''} section`}
      id={widget.anchor || undefined}
      data-careers=''
      aria-labelledby={hasHeading ? headingId : undefined}
    >
      <div className='container s-careers__inner'>
        <div className='s-careers__content'>
          <SectionHeading
            id={headingId}
            eyebrow={widget.eyebrow}
            title={widget.title}
            level={widget.headingLevel}
            align={widget.align}
            size='l'
          />
          {widget.body
            ? <p className='s-careers__body t-lead-careers'>{widget.body}</p>
            : null}
          {hasCta
            ? (
              <div className='s-careers__cta'>
                <Button
                  apos={apos}
                  cta={widget.cta}
                  arrow={widget.cta?.showArrow !== false}
                />
              </div>
            )
            : null}
        </div>
        {image
          ? (
            <div className='s-careers__media'>
              <Picture
                apos={apos}
                image={image}
                sizes='(min-width: 1200px) 535px, calc(100vw - 28px)'
              />
            </div>
          )
          : null}
      </div>
    </section>
  );
}
