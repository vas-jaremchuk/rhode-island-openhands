// Impact — reference/spec/02-design-system.md node map row 3,
// reference/spec/04-frontend.md §Section layouts (Impact) and
// reference/spec/03-backend.md §6 (`impact-widget`).
//
// The brand gradient covers the photo at 70% (node map row 3, §Colour tokens:
// "--g-brand over photo at 70% opacity"). The heading and lead are white on the
// gradient; the four statistics sit in one row of 196 px columns on desktop and
// stack as 309 px columns on mobile (§Components `stat`).
import {
  Picture, SectionHeading, VideoEmbed
} from '../../../views/components/ui.jsx';

// §Components `stat`: the value is the term and the label describes it, so the
// label is the `<dt>` and the value the `<dd>`; the stylesheet orders the value
// first visually, as in the Figma frame.
function Stat({ stat }) {
  return (
    <div className='s-impact__stat'>
      <dt className='s-impact__stat-label t-stat-label'>{stat.label}</dt>
      <dd className='s-impact__stat-value t-stat'>{stat.value}</dd>
    </div>
  );
}

export default function ({ widget }, { apos }) {
  const background = widget._background?.[0];
  const headingId = `s-impact-heading-${widget._id || 'default'}`;
  const hasHeading = Boolean(widget.eyebrow || widget.title);
  const stats = (widget.stats || [])
    .filter((stat) => stat?.value?.trim() || stat?.label?.trim());

  return (
    <section
      className='s-impact section'
      id={widget.anchor || undefined}
      data-s-impact=''
      aria-labelledby={hasHeading ? headingId : undefined}
    >
      {background
        ? (
          <div className='s-impact__media' aria-hidden='true'>
            <Picture apos={apos} image={background} sizes='100vw' />
          </div>
        )
        : null}
      <div className='s-impact__gradient' aria-hidden='true' />
      <div className='container s-impact__content'>
        <SectionHeading
          id={headingId}
          eyebrow={widget.eyebrow}
          title={widget.title}
          level={widget.headingLevel}
          align={widget.align}
          tone='white'
          size='l'
        />
        {widget.lead
          ? <p className='s-impact__lead t-lead-impact'>{widget.lead}</p>
          : null}
        {widget.video
          ? (
            <div className='s-impact__video'>
              <VideoEmbed apos={apos} video={widget.video} />
            </div>
          )
          : null}
        {stats.length
          ? (
            <dl className='s-impact__stats'>
              {stats.map((stat) => <Stat stat={stat} />)}
            </dl>
          )
          : null}
      </div>
    </section>
  );
}
