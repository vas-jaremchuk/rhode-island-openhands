// From our community — Task 18. The `community-feed-widget` schema from
// reference/spec/03-backend.md §6, its entry in `seed/home.js`, the `load` rule
// that keeps drafts off the public page, and the section `views/widget.jsx`
// renders (reference/spec/04-frontend.md §Section layouts, Community).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import {
  startApos, testDbPath
} from './helpers.mjs';

const TITLES = [
  'Organogenesis Congratulates Dr. Arthur-Paul Petrosinelli on His Appointment to the Rhode Island Board of Education',
  'New Biomanufacturing Facility Opened In Smithfield, RI',
  'Today, we had the honor of welcoming RI Governor Dan McKee to our new Smithfield facility'
];

describe('community section', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;

  const widgetModule = () => site.apos.modules['community-feed-widget'];
  const postModule = () => site.apos.modules['community-post'];
  const globalModule = () => site.apos.modules['@apostrophecms/global'];
  const draftReq = () => site.apos.task.getReq({ mode: 'draft' });
  const anonReq = () => site.apos.task.getAnonReq();
  // Widget schemas are arrays; an object field's `fields` is an `{ add }` map.
  const field = (schema, name) => {
    if (Array.isArray(schema)) {
      return schema.find((candidate) => candidate.name === name);
    }
    const fields = schema?.add || schema;
    return fields?.[name];
  };

  const draftHome = () => site.apos.page.find(draftReq(), { slug: '/' }).toObject();
  const communityWidget = async () => {
    const home = await draftHome();
    return home.main?.items?.find((item) => item.type === 'community-feed');
  };
  const homeHtml = async () => {
    const response = await fetch(`${site.url}/`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const sectionHtml = async () => {
    const html = await homeHtml();
    const start = html.indexOf('<section class="s-community');
    assert.ok(start !== -1, 'the page has a community section');
    return html.slice(start, html.indexOf('</section>', start));
  };

  before(async () => {
    site = await startApos({ db });
    await site.apos.task.invoke('site:seed');
  });

  after(async () => {
    await site.stop();
  });

  describe('schema', () => {
    it('is a section widget without Apostrophe’s wrapper class', () => {
      assert.ok(widgetModule(), 'the community-feed-widget module is active');
      assert.equal(widgetModule().options.label, 'From our community');
      assert.equal(widgetModule().options.className, false);
    });

    it('has the §6 fields plus the anchor every section widget gets', () => {
      const { schema } = widgetModule();

      assert.equal(field(schema, 'eyebrow').type, 'string');
      assert.equal(field(schema, 'title').required, true);
      assert.deepEqual(
        field(schema, 'headingLevel').choices.map((choice) => choice.value),
        [ 'h2', 'h3' ]
      );
      assert.equal(field(schema, 'headingLevel').def, 'h2');
      assert.deepEqual(
        field(schema, 'align').choices.map((choice) => choice.value),
        [ 'center', 'left' ]
      );
      assert.equal(field(schema, 'align').def, 'left');

      const mode = field(schema, 'mode');
      assert.equal(mode.type, 'select');
      assert.deepEqual(
        mode.choices.map((choice) => choice.value),
        [ 'latest', 'manual' ]
      );
      assert.equal(mode.def, 'latest');

      const limit = field(schema, 'limit');
      assert.equal(limit.type, 'integer');
      assert.equal(limit.min, 1);
      assert.equal(limit.max, 12);
      assert.equal(limit.def, 6);
      assert.deepEqual(limit.if, { mode: 'latest' });

      const posts = field(schema, '_posts');
      assert.equal(posts.type, 'relationship');
      assert.equal(posts.withType, 'community-post');
      assert.equal(posts.max, 12);
      assert.deepEqual(posts.if, { mode: 'manual' });

      const anchor = field(schema, 'anchor');
      assert.equal(anchor.type, 'string');
      assert.equal(anchor.max, 80);
    });

    it('is allowed in the home page main area', () => {
      const schema = site.apos.modules['@apostrophecms/home-page'].schema;
      const main = field(schema, 'main');

      assert.ok(main.options.widgets['community-feed'], 'the main area offers the community feed');
    });
  });

  describe('seed', () => {
    it('puts the community feed fourth in the published home page area', async () => {
      const home = await site.apos.page
        .find(anonReq(), { slug: '/' })
        .toObject();

      assert.equal(home.main.items[0].type, 'hero');
      assert.equal(home.main.items[1].type, 'feature-section');
      assert.equal(home.main.items[2].type, 'impact');
      assert.equal(home.main.items[3].type, 'community-feed');
      assert.equal(
        home.main.items.filter(({ type }) => type === 'community-feed').length,
        1
      );
    });

    it('fills the Figma copy with the latest posts', async () => {
      const widget = await communityWidget();

      assert.equal(widget.eyebrow, 'From our');
      assert.equal(widget.title, 'Community');
      assert.equal(widget.align, 'left');
      assert.equal(widget.mode, 'latest');
      assert.equal(widget.limit, 6);
    });

    it('adds no second community feed when the seed runs again', async () => {
      const before = await communityWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const feeds = home.main.items.filter(({ type }) => type === 'community-feed');

      assert.equal(feeds.length, 1);
      assert.equal(feeds[0]._id, before._id);
    });
  });

  describe('rendered section', () => {
    it('renders one community section with the left title-l heading', async () => {
      const section = await sectionHtml();

      assert.match(section, /^<section class="s-community section"/);
      assert.match(section, /aria-labelledby="s-community-heading-[^"]+"/);
      assert.match(section, /class="c-section-heading c-section-heading--left c-section-heading--blue"/);
      assert.match(section, /class="c-section-heading__eyebrow t-eyebrow">From our</);
      assert.match(section, /class="c-section-heading__title t-title-l">Community</);
    });

    it('renders the shared carousel with the seeded posts', async () => {
      const section = await sectionHtml();

      assert.match(section, /class="c-carousel" data-carousel="desktop"/);
      assert.match(section, /class="c-carousel__track" role="region" aria-roledescription="carousel" aria-label="Community"/);
      assert.equal((section.match(/class="c-carousel__slide"/g) || []).length, 3);
      assert.equal((section.match(/class="s-community__card"/g) || []).length, 3);
      assert.match(section, /data-carousel-prev/);
      assert.match(section, /data-carousel-next/);
      assert.match(section, /class="c-carousel__progress" aria-hidden="true"/);
    });

    it('renders each post card in newest-first order with its avatar, meta, link and excerpt', async () => {
      const section = await sectionHtml();
      const positions = TITLES.map((title) => section.indexOf(title));

      assert.ok(positions.every((position) => position !== -1), 'every title renders');
      assert.ok(
        positions[0] < positions[1] && positions[1] < positions[2],
        'the cards follow the seed order, newest first'
      );

      // The seeded posts have no avatar of their own, so the Global default
      // avatar fills the circle (reference/spec/03-backend.md §5). The avatar is
      // decorative next to the author name, so its alt is empty.
      assert.equal((section.match(/class="s-community__avatar"/g) || []).length, 3);
      assert.equal(
        (section.match(/src="[^"]*community-avatar[^"]*"/g) || []).length,
        3
      );
      assert.match(section, /class="s-community__author t-post-author">Organogenesis</);
      assert.match(section, /class="s-community__meta t-meta-post"><span>\d+d<\/span>/);
      assert.match(section, /class="s-community__meta-sep" aria-hidden="true">•</);
      assert.match(section, /#globe/);
      assert.match(section, /class="s-community__title-link" href="https:\/\/www\.organogenesis\.com\/"/);
      assert.match(section, /class="s-community__excerpt t-body-l">Organogenesis is pleased to congratulate/);
      assert.match(section, /class="c-link-more" href="https:\/\/www\.organogenesis\.com\/">Read more</);
      assert.match(section, /loading="lazy"/);
    });

    it('uses the anchor field as the section id', async () => {
      const widget = await communityWidget();
      const html = await widgetModule().output(draftReq(), {
        ...widget,
        anchor: 'community-anchor'
      }, {});

      assert.match(html, /<section class="s-community section" id="community-anchor"/);
    });
  });

  describe('load', () => {
    const load = async (widget, req = anonReq()) => {
      await widgetModule().load(req, [ widget ]);
      return widget._feedPosts;
    };

    it('shows the newest published posts and falls back to the Global avatar', async () => {
      const posts = await load({
        mode: 'latest',
        limit: 6
      });

      assert.deepEqual(posts.map((post) => post.title), TITLES);
      assert.ok(
        posts.every((post) => post._avatar?.[0]?.title === 'Organogenesis avatar'),
        'the default avatar fills every card'
      );
    });

    it('honours the limit', async () => {
      const posts = await load({
        mode: 'latest',
        limit: 2
      });

      assert.deepEqual(posts.map((post) => post.title), TITLES.slice(0, 2));
    });

    it('uses the manual relationship when the editor picks posts', async () => {
      const chosen = (await postModule().find(anonReq(), {}).toArray()).slice(1, 3);
      const posts = await load({
        mode: 'manual',
        postsIds: chosen.map((post) => post._id)
      });

      assert.deepEqual(
        posts.map((post) => post._id),
        chosen.map((post) => post._id)
      );
    });

    it('never shows a draft post to the public and shows it in edit mode', async () => {
      const image = await site.apos.image.find(draftReq(), {}).toObject();
      const draft = await postModule().insert(draftReq(), {
        title: 'A draft community post',
        excerpt: 'Only editors see this.',
        _image: [ { _id: image._id } ],
        postedAt: '2099-01-01',
        source: 'linkedin',
        authorName: 'Organogenesis',
        url: 'https://www.organogenesis.com/'
      });

      const publicPosts = await load({
        mode: 'latest',
        limit: 12
      });
      assert.ok(
        publicPosts.every((post) => post._id !== draft._id),
        'the draft is not in the public feed'
      );

      const editorPosts = await load({
        mode: 'latest',
        limit: 12
      }, draftReq());
      assert.ok(
        editorPosts.some((post) => post._id === draft._id),
        'the draft is in the edit-mode feed'
      );
    });

    it('keeps a post\'s own avatar instead of the Global default', async () => {
      const images = await site.apos.image.find(draftReq(), {}).toArray();
      const own = images.find(({ title }) => title !== 'Organogenesis avatar');
      const post = await postModule().insert(draftReq(), {
        title: 'A post with its own avatar',
        excerpt: 'The card uses the avatar set on the post.',
        _image: [ { _id: own._id } ],
        _avatar: [ { _id: own._id } ],
        postedAt: '2099-01-02',
        source: 'linkedin',
        authorName: 'Organogenesis',
        url: 'https://www.organogenesis.com/'
      });

      const posts = await load({
        mode: 'latest',
        limit: 12
      }, draftReq());
      const found = posts.find((candidate) => candidate._id === post._id);

      assert.equal(found._avatar?.[0]?.title, own.title);
    });
  });

  // The global module is asserted through the rendered card above; keep the
  // helper referenced so a future change to the avatar field is noticed here.
  it('has a Global default avatar for posts without one', async () => {
    const global = await globalModule().findGlobal(anonReq());

    assert.equal(global._defaultAvatar?.[0]?.title, 'Organogenesis avatar');
  });
});
