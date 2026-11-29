// News & Events — Task 20. The `news-feed-widget` schema from
// reference/spec/03-backend.md §6, its entry in `seed/home.js`, the `latest`
// ordering rule and the section `views/widget.jsx` renders
// (reference/spec/04-frontend.md §Section layouts, News).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import {
  startApos, testDbPath
} from './helpers.mjs';

// reference/screens/news@1440.png, newest first.
const SEEDED = [
  {
    title: 'Organogenesis Unveils Plans for New Biomanufacturing Facility in Smithfield, RI',
    date: 'December 18, 2025'
  },
  {
    title: 'The Organogenesis Team Celebrates The Completion of Phase I of Construction',
    date: 'November 10, 2025'
  },
  {
    title: 'Organogenesis Unveils Plans for New Biomanufacturing Facility in Smithfield, RI',
    date: 'April 8, 2025'
  }
];

describe('news section', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;

  const widgetModule = () => site.apos.modules['news-feed-widget'];
  const newsModule = () => site.apos.modules['news-item'];
  const draftReq = () => site.apos.task.getReq({ mode: 'draft' });
  const publishedReq = () => site.apos.task.getReq({ mode: 'published' });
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
  const newsWidget = async () => {
    const home = await draftHome();
    return home.main?.items?.find((item) => item.type === 'news-feed');
  };
  const homeHtml = async () => {
    const response = await fetch(`${site.url}/`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const sectionHtml = async () => {
    const html = await homeHtml();
    const start = html.indexOf('<section class="s-news');
    assert.ok(start !== -1, 'the page has a news section');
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
      assert.ok(widgetModule(), 'the news-feed-widget module is active');
      assert.equal(widgetModule().options.label, 'News & events');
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
      assert.equal(field(schema, 'align').def, 'center');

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
      assert.equal(limit.def, 3);
      assert.deepEqual(limit.if, { mode: 'latest' });

      const items = field(schema, '_items');
      assert.equal(items.type, 'relationship');
      assert.equal(items.withType, 'news-item');
      assert.equal(items.max, 12);
      assert.deepEqual(items.if, { mode: 'manual' });

      const cta = field(schema, 'cta');
      assert.equal(cta.type, 'object');
      assert.ok(field(cta.fields, 'label'), 'the cta has a label');
      assert.ok(field(cta.fields, 'url'), 'the cta has a url');
      assert.equal(field(cta.fields, 'newTab').def, false);
      assert.equal(field(cta.fields, 'showArrow').def, true);

      const anchor = field(schema, 'anchor');
      assert.equal(anchor.type, 'string');
      assert.equal(anchor.max, 80);
    });

    it('is allowed in the home page main area', () => {
      const schema = site.apos.modules['@apostrophecms/home-page'].schema;
      const main = field(schema, 'main');

      assert.ok(main.options.widgets['news-feed'], 'the main area offers the news feed');
    });
  });

  describe('seed', () => {
    it('puts the news feed sixth in the published home page area', async () => {
      const home = await site.apos.page
        .find(anonReq(), { slug: '/' })
        .toObject();

      assert.equal(home.main.items[0].type, 'hero');
      assert.equal(home.main.items[1].type, 'feature-section');
      assert.equal(home.main.items[1].variant, 'collage');
      assert.equal(home.main.items[2].type, 'impact');
      assert.equal(home.main.items[3].type, 'community-feed');
      assert.equal(home.main.items[4].type, 'feature-section');
      assert.equal(home.main.items[4].variant, 'partners');
      assert.equal(home.main.items[5].type, 'news-feed');
      assert.equal(
        home.main.items.filter(({ type }) => type === 'news-feed').length,
        1
      );
    });

    it('fills the Figma copy', async () => {
      const widget = await newsWidget();

      assert.equal(widget.eyebrow, 'The latest');
      assert.equal(widget.title, 'News & events');
      assert.equal(widget.mode, 'latest');
      assert.equal(widget.limit, 3);
      assert.equal(widget.cta.label, 'View all news & events');
      // Q-11: the button goes to the Organogenesis site.
      assert.equal(widget.cta.url, 'https://www.organogenesis.com/');
      assert.equal(widget.cta.showArrow, true);
    });

    it('adds no second news feed when the seed runs again', async () => {
      const before = await newsWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const feeds = home.main.items.filter(({ type }) => type === 'news-feed');

      assert.equal(feeds.length, 1);
      assert.equal(feeds[0]._id, before._id);
    });
  });

  describe('rendered section', () => {
    it('renders one news section with the centred title-xl heading', async () => {
      const section = await sectionHtml();

      assert.match(section, /^<section class="s-news section"/);
      assert.match(section, /aria-labelledby="s-news-heading-[^"]+"/);
      assert.match(section, /class="c-section-heading c-section-heading--center c-section-heading--blue"/);
      assert.match(section, /class="c-section-heading__eyebrow t-eyebrow">The latest</);
      assert.match(section, /class="c-section-heading__title t-title-xl">News &amp; events</);
    });

    it('renders three cards in a mobile-only carousel', async () => {
      const section = await sectionHtml();

      assert.match(section, /class="c-carousel c-carousel--mobile-only" data-carousel="mobile-only"/);
      assert.equal((section.match(/class="c-carousel__slide"/g) || []).length, 3);
      assert.equal((section.match(/class="s-news__card"/g) || []).length, 3);
      assert.match(section, /data-carousel-prev/);
      assert.match(section, /data-carousel-next/);
      assert.match(section, /class="c-carousel__progress" aria-hidden="true"/);
    });

    it('renders the three newest items newest first with their icon, date, title, excerpt and link', async () => {
      const section = await sectionHtml();
      // Two cards share a title, so the unique date is the ordering probe.
      const positions = SEEDED.map(({ date }) => section.indexOf(`>${date}<`));

      assert.ok(
        SEEDED.every(({ title }) => section.includes(title)),
        'every title renders'
      );
      assert.ok(positions.every((position) => position !== -1), 'every date renders');
      assert.ok(
        positions[0] < positions[1] && positions[1] < positions[2],
        'the cards follow the seed order, newest first'
      );

      // §5 `kind` drives the icon: two news items and one event.
      assert.equal((section.match(/#newspaper/g) || []).length, 2);
      assert.equal((section.match(/#calendar-days/g) || []).length, 1);

      for (const { date } of SEEDED) {
        assert.ok(section.includes(`class="s-news__date">${date}<`), `${date} renders`);
      }
      assert.match(section, /class="s-news__meta t-meta"/);
      assert.match(section, /class="s-news__title t-card-title" id="s-news-card-/);
      assert.match(section, /class="s-news__excerpt t-body">Organogenesis Smithfield will add/);
      assert.match(section, /class="c-link-more" href="https:\/\/www\.organogenesis\.com\/">Read more</);
    });

    it('renders the centred button', async () => {
      const section = await sectionHtml();

      assert.match(section, /class="s-news__cta"/);
      assert.match(section, /class="c-btn c-btn--solid" href="https:\/\/www\.organogenesis\.com\/"/);
      assert.match(section, /class="c-btn__label">View all news &amp; events</);
      assert.match(section, /#arrow-right/);
    });

    it('uses the anchor field as the section id', async () => {
      const widget = await newsWidget();
      const html = await widgetModule().output(draftReq(), {
        ...widget,
        anchor: 'news-anchor'
      }, {});

      assert.match(html, /<section class="s-news section" id="news-anchor"/);
    });
  });

  describe('load', () => {
    const load = async (widget, req = anonReq()) => {
      await widgetModule().load(req, [ widget ]);
      return widget._items;
    };

    it('shows the three newest published items, newest first', async () => {
      const newer = await newsModule().insert(publishedReq(), {
        title: 'A newer published item',
        kind: 'news',
        date: '2099-06-01',
        excerpt: 'This item is newer than the seeded ones.',
        link: 'https://www.organogenesis.com/'
      });
      // A draft must never reach the public feed, even with the newest date.
      await newsModule().insert(draftReq(), {
        title: 'A draft item',
        kind: 'event',
        date: '2099-07-01',
        excerpt: 'Only editors see this.',
        link: 'https://www.organogenesis.com/'
      });

      const items = await load({
        mode: 'latest',
        limit: 3
      });

      assert.deepEqual(items.map((item) => item.title), [
        newer.title,
        SEEDED[0].title,
        SEEDED[1].title
      ]);
    });

    it('honours the limit', async () => {
      const items = await load({
        mode: 'latest',
        limit: 2
      });

      assert.equal(items.length, 2);
    });

    it('uses the manual relationship when the editor picks items', async () => {
      const chosen = (await newsModule().find(anonReq(), {}).toArray()).slice(1, 3);
      const items = await load({
        mode: 'manual',
        itemsIds: chosen.map((item) => item._id)
      });

      assert.deepEqual(
        items.map((item) => item._id),
        chosen.map((item) => item._id)
      );
    });

    it('clamps a missing limit to the default of 3', async () => {
      const items = await load({
        mode: 'latest'
      });

      assert.equal(items.length, 3);
    });
  });
});
