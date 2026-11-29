// Impact — Task 17. The `impact-widget` schema from
// reference/spec/03-backend.md §6, its entry in `seed/home.js`, the four-entry
// limit and the section `views/widget.jsx` renders
// (reference/spec/04-frontend.md §Section layouts, Impact).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import {
  login, startApos, testDbPath
} from './helpers.mjs';

const TITLE = 'Making a difference';
const LEAD = 'New England is our home, and our investment in Smithfield strengthens our ties to the region. We\'re driving economic growth, fostering collaboration, and creating exciting career opportunities in biotech, biomanufacturing, and research.';

// Apostrophe escapes the text it renders; `&` in the fourth label becomes
// `&amp;` in the HTML.
function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const STATS = [
  {
    value: '$59M',
    label: 'in annual statewide economic output'
  },
  {
    value: '$30M',
    label: 'increase in Rhode Island\'s annual GDP'
  },
  {
    value: '$642K',
    label: 'annual boost in state tax revenue'
  },
  {
    value: '391',
    label: 'job-years created in construction & related industries'
  }
];

describe('impact section', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;
  let jar;

  const widgetModule = () => site.apos.modules['impact-widget'];
  const draftReq = () => site.apos.task.getReq({ mode: 'draft' });
  // Widget schemas are arrays; an object field's `fields` is an `{ add }` map.
  const field = (schema, name) => {
    if (Array.isArray(schema)) {
      return schema.find((candidate) => candidate.name === name);
    }
    const fields = schema?.add || schema;
    return fields?.[name];
  };

  const draftHome = () => site.apos.page.find(draftReq(), { slug: '/' }).toObject();
  const impactWidget = async () => {
    const home = await draftHome();
    return home.main?.items?.find((item) => item.type === 'impact');
  };
  const homeHtml = async () => {
    const response = await fetch(`${site.url}/`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const sectionHtml = async () => {
    const html = await homeHtml();
    const start = html.indexOf('<section class="s-impact');
    assert.ok(start !== -1, 'the page has an impact section');
    return html.slice(start, html.indexOf('</section>', start));
  };

  before(async () => {
    site = await startApos({ db });
    await site.apos.task.invoke('site:seed');
    jar = await login(site.url, 'admin', 'admin');
  });

  after(async () => {
    await site.stop();
  });

  describe('schema', () => {
    it('is a section widget without Apostrophe’s wrapper class', () => {
      assert.ok(widgetModule(), 'the impact-widget module is active');
      assert.equal(widgetModule().options.label, 'Impact');
      assert.equal(widgetModule().options.className, false);
    });

    it('has the §6 fields plus the anchor every section widget gets', () => {
      const { schema } = widgetModule();

      assert.equal(field(schema, 'eyebrow').type, 'string');
      assert.equal(field(schema, 'title').required, true);
      assert.equal(field(schema, 'lead').type, 'string');

      const video = field(schema, 'video');
      assert.equal(video.type, 'object');
      assert.equal(field(video.fields, 'media').type, 'oembed');
      assert.equal(field(video.fields, 'media').required, true);
      assert.equal(field(video.fields, '_poster').withType, '@apostrophecms/image');
      assert.equal(field(video.fields, 'title').required, true);

      const stats = field(schema, 'stats');
      assert.equal(stats.type, 'array');
      assert.equal(stats.min, 1);
      assert.equal(stats.max, 4);
      assert.equal(stats.titleField, 'value');
      assert.equal(field(stats.fields, 'value').max, 8);
      assert.equal(field(stats.fields, 'label').max, 60);

      const background = field(schema, '_background');
      assert.equal(background.type, 'relationship');
      assert.equal(background.withType, '@apostrophecms/image');
      assert.equal(background.max, 1);

      const anchor = field(schema, 'anchor');
      assert.equal(anchor.type, 'string');
      assert.equal(anchor.max, 80);
    });

    it('is allowed in the home page main area', () => {
      const schema = site.apos.modules['@apostrophecms/home-page'].schema;
      const main = field(schema, 'main');

      assert.ok(main.options.widgets.impact, 'the main area offers the impact widget');
    });
  });

  describe('seed', () => {
    it('puts the impact third in the published home page area', async () => {
      const home = await site.apos.page
        .find(site.apos.task.getAnonReq(), { slug: '/' })
        .toObject();

      assert.equal(home.main.items[0].type, 'hero');
      assert.equal(home.main.items[1].type, 'feature-section');
      assert.equal(home.main.items[2].type, 'impact');
      assert.equal(home.main.items.filter(({ type }) => type === 'impact').length, 1);
    });

    it('fills the Figma copy, video, background and statistics', async () => {
      const widget = await impactWidget();

      assert.equal(widget.eyebrow, 'How we\'re');
      assert.equal(widget.title, TITLE);
      assert.equal(widget.lead, LEAD);
      assert.equal(widget.video.media.url, 'https://www.youtube.com/watch?v=YqP8s2M4xig');
      assert.equal(widget.video.title, 'Making a difference in Rhode Island');
      assert.equal(widget.video._poster[0].title, 'Impact video poster');
      assert.equal(widget._background[0].title, 'Impact background');
      assert.deepEqual(
        widget.stats.map(({ value, label }) => ({
          value,
          label
        })),
        STATS
      );
    });

    it('adds no second impact when the seed runs again', async () => {
      const before = await impactWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const impacts = home.main.items.filter(({ type }) => type === 'impact');

      assert.equal(impacts.length, 1);
      assert.equal(impacts[0]._id, before._id);
    });
  });

  describe('rendered section', () => {
    it('renders one impact section with the white heading, eyebrow and lead', async () => {
      const section = await sectionHtml();

      assert.match(section, /^<section class="s-impact section"/);
      assert.match(section, /aria-labelledby="s-impact-heading-[^"]+"/);
      assert.match(section, /class="c-section-heading c-section-heading--center c-section-heading--white"/);
      assert.match(section, /class="c-section-heading__eyebrow t-eyebrow">How we're</);
      assert.match(section, new RegExp(`class="c-section-heading__title t-title-l">${TITLE}</`));
      assert.match(section, new RegExp(`<p class="s-impact__lead t-lead-impact">${LEAD}</p>`));
    });

    it('renders the background photo under the gradient and the video poster lazily', async () => {
      const section = await sectionHtml();

      assert.match(section, /<div class="s-impact__media" aria-hidden="true">/);
      assert.match(section, /class="c-picture" src="[^"]*impact-background[^"]*"/);
      assert.match(section, /<div class="s-impact__gradient" aria-hidden="true"><\/div>/);
      assert.match(section, /class="s-impact__video"/);
      assert.match(section, /class="c-video-embed" data-video-embed data-video-url="https:\/\/www\.youtube\.com\/watch\?v=YqP8s2M4xig"/);
      assert.match(section, /class="c-picture" src="[^"]*impact-video-poster[^"]*"/);
      assert.match(section, /loading="lazy"/);
      assert.doesNotMatch(section, /fetchpriority="high"/);
    });

    it('renders the four statistics as a definition list in seed order', async () => {
      const section = await sectionHtml();
      const start = section.indexOf('<dl class="s-impact__stats">');
      assert.ok(start !== -1, 'the statistics are a <dl>');
      const stats = section.slice(start);

      assert.equal((stats.match(/class="s-impact__stat"/g) || []).length, 4);
      assert.equal((stats.match(/class="s-impact__stat-label t-stat-label"/g) || []).length, 4);
      assert.equal((stats.match(/class="s-impact__stat-value t-stat"/g) || []).length, 4);

      for (const { value, label } of STATS) {
        assert.ok(
          stats.includes(`<dt class="s-impact__stat-label t-stat-label">${escapeHtml(label)}</dt>`),
          `the label "${label}" renders`
        );
        assert.ok(
          stats.includes(`<dd class="s-impact__stat-value t-stat">${escapeHtml(value)}</dd>`),
          `the value "${value}" renders`
        );
      }
    });

    it('uses the anchor field as the section id', async () => {
      const widget = await impactWidget();
      const html = await widgetModule().output(draftReq(), {
        ...widget,
        anchor: 'impact-anchor'
      }, {});

      assert.match(html, /<section class="s-impact section" id="impact-anchor"/);
    });
  });

  describe('statistics count', () => {
    const patchHome = async (stats) => {
      const home = await draftHome();
      const main = structuredClone(home.main);
      const item = main.items.find(({ type }) => type === 'impact');
      item.stats = stats(item.stats);
      return jar.patch(`/api/v1/@apostrophecms/page/${encodeURIComponent(home._id)}`, { main });
    };

    it('fails a save with five entries and reports the field', async () => {
      const response = await patchHome((stats) => [
        ...stats,
        {
          value: '1',
          label: 'a fifth figure'
        }
      ]);
      const body = await response.json();

      assert.equal(response.status, 400);
      // Apostrophe's array converter enforces `max`; the area nests the error
      // under the widget, so the path names the field.
      assert.match(JSON.stringify(body), /stats/);
    });

    it('keeps the four seeded statistics after a rejected save', async () => {
      const widget = await impactWidget();

      assert.equal(widget.stats.length, 4);
    });

    it('saves four entries', async () => {
      const response = await patchHome((stats) => stats);

      assert.equal(response.status, 200);
      const saved = await response.json();
      const item = saved.main.items.find(({ type }) => type === 'impact');
      assert.equal(item.stats.length, 4);
    });
  });
});
