// News & Events — reference/spec/02-design-system.md node map row 6,
// reference/spec/04-frontend.md §Section layouts (News) and
// reference/spec/03-backend.md §6 (`news-feed-widget`).
//
// A centred `title-xl` heading, the three `news-card`s in the wide container
// and a centred button. Below `lg` the cards are the shared `Carousel` variant
// `mobile-only`: 333 px slides with the progress bar and the chevrons under
// them (reference/screens/news@375.png).
import {
  Button, Carousel, Icon, LinkMore, SectionHeading
} from '../../../views/components/ui.jsx';

// §5 `news-item.date` is displayed as `MMMM D, YYYY`. A date-only value is
// pinned to UTC midnight so the server's timezone cannot move it a day.
const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC'
});

function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!match) {
    return '';
  }
  return DATE_FORMAT.format(new Date(Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  )));
}

// §5 `news-item.kind` drives the icon: news → newspaper, event → calendar-days
// (Q-2, the Font Awesome Free sprite).
function kindIcon(kind) {
  return kind === 'event' ? 'calendar-days' : 'newspaper';
}

function NewsCard({
  item, index, apos, readMoreLabel
}) {
  const titleId = `s-news-card-${item._id || index}`;

  return (
    <article className='s-news__card' aria-labelledby={titleId}>
      <p className='s-news__meta t-meta'>
        <Icon apos={apos} name={kindIcon(item.kind)} />
        <span className='s-news__date'>{formatDate(item.date)}</span>
      </p>
      <h3 className='s-news__title t-card-title' id={titleId}>{item.title}</h3>
      {item.excerpt
        ? <p className='s-news__excerpt t-body'>{item.excerpt}</p>
        : null}
      <div className='s-news__more'>
        <LinkMore
          url={item.link}
          label={readMoreLabel}
          newTab={item.newTab}
        />
      </div>
    </article>
  );
}

export default function ({ widget }, { apos, __t }) {
  const items = widget._items || [];
  const title = widget.title?.trim();
  const headingId = `s-news-heading-${widget._id || 'default'}`;
  const hasHeading = Boolean(widget.eyebrow || title);
  const hasCta = Boolean(widget.cta?.label?.trim() && widget.cta?.url?.trim());
  const readMoreLabel = __t('project:readMore');

  return (
    <section
      className='s-news section'
      id={widget.anchor || undefined}
      data-news-feed=''
      aria-labelledby={hasHeading ? headingId : undefined}
    >
      <div className='container container--wide'>
        <SectionHeading
          id={headingId}
          eyebrow={widget.eyebrow}
          title={widget.title}
          level={widget.headingLevel}
          align={widget.align}
          size='xl'
        />
        {items.length
          ? (
            <Carousel apos={apos} label={title || 'News & events'} variant='mobile-only'>
              {items.map((item, index) => (
                <NewsCard
                  item={item}
                  index={index}
                  apos={apos}
                  readMoreLabel={readMoreLabel}
                />
              ))}
            </Carousel>
          )
          : null}
        {hasCta
          ? (
            <div className='s-news__cta'>
              <Button
                apos={apos}
                cta={widget.cta}
                arrow={widget.cta?.showArrow !== false}
              />
            </div>
          )
          : null}
      </div>
    </section>
  );
}
