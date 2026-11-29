// From our community — reference/spec/02-design-system.md node map row 4,
// reference/spec/04-frontend.md §Section layouts (Community) and
// reference/spec/03-backend.md §6 (`community-feed-widget`).
//
// One large `post-card` at a time in the shared scroll-snap `Carousel`; the
// heading sits left and the two 60 × 60 controls sit top right on desktop,
// while below `lg` the heading centres and the controls (progress bar and
// chevrons) follow the cards (reference/screens/community@375.png).
import {
  Carousel, Icon, LinkMore, Picture, SectionHeading
} from '../../../views/components/ui.jsx';

// `post-card` (reference/spec/02-design-system.md §Components): the square
// image is 494 px beside the content on desktop and 333 px above it on mobile.
const DESKTOP_IMAGE_SIZES = '(min-width: 1200px) 494px, 333px';

function PostCard({
  post, apos, relativeDate, readMoreLabel
}) {
  const image = post._image?.[0];
  const avatar = post._avatar?.[0];
  const titleId = `s-community-post-${post._id || 'default'}`;
  const author = post.authorName?.trim();

  return (
    <article className='s-community__card' aria-labelledby={titleId}>
      {image
        ? (
          <div className='s-community__media'>
            <Picture apos={apos} image={image} sizes={DESKTOP_IMAGE_SIZES} />
          </div>
        )
        : null}
      <div className='s-community__content'>
        <div className='s-community__head'>
          {avatar
            ? (
              <div className='s-community__avatar'>
                <Picture apos={apos} image={avatar} sizes='60px' />
              </div>
            )
            : null}
          <div className='s-community__byline'>
            {author
              ? <p className='s-community__author t-post-author'>{author}</p>
              : null}
            <p className='s-community__meta t-meta-post'>
              <span>{relativeDate(post.postedAt)}</span>
              {/* The separator and network mark are decorative; the date is
                  the information a screen reader needs (Q-2 globe icon). */}
              <span className='s-community__meta-sep' aria-hidden='true'>•</span>
              <Icon apos={apos} name='globe' />
            </p>
          </div>
        </div>
        <h3 className='s-community__title t-post-title' id={titleId}>
          <a className='s-community__title-link' href={post.url}>{post.title}</a>
        </h3>
        {post.excerpt
          ? <p className='s-community__excerpt t-body-l'>{post.excerpt}</p>
          : null}
        <div className='s-community__more'>
          <LinkMore url={post.url} label={readMoreLabel} />
        </div>
      </div>
    </article>
  );
}

export default function ({ widget }, {
  apos, helpers, __t
}) {
  const posts = widget._feedPosts || [];
  const title = widget.title?.trim();
  const headingId = `s-community-heading-${widget._id || 'default'}`;
  const hasHeading = Boolean(widget.eyebrow || title);
  // The module helper keeps the formatter in one place for JSX and Nunjucks
  // (modules/community-post/index.js).
  const relativeDate = helpers.communityPost.relativeDate;
  const readMoreLabel = __t('project:readMore');

  return (
    <section
      className='s-community section'
      id={widget.anchor || undefined}
      data-community-feed=''
      aria-labelledby={hasHeading ? headingId : undefined}
    >
      <div className='container'>
        <div className='s-community__layout'>
          <SectionHeading
            id={headingId}
            eyebrow={widget.eyebrow}
            title={widget.title}
            level={widget.headingLevel}
            align={widget.align}
            size='l'
          />
          {posts.length
            ? (
              <Carousel apos={apos} label={title || 'Community posts'}>
                {posts.map((post) => (
                  <PostCard
                    post={post}
                    apos={apos}
                    relativeDate={relativeDate}
                    readMoreLabel={readMoreLabel}
                  />
                ))}
              </Carousel>
            )
            : null}
        </div>
      </div>
    </section>
  );
}
