// About — Task 22. The `about-widget` schema from
// reference/spec/03-backend.md §6, its entry in `seed/home.js` and the section
// `views/widget.jsx` renders (reference/spec/04-frontend.md §Section layouts,
// About).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import {
  startApos, testDbPath
} from './helpers.mjs';

const BODY = 'Organogenesis Holdings Inc. is a leading regenerative medicine company developing, manufacturing, and commercializing advanced solutions for wound care, surgical applications, and sports medicine. We offer a comprehensive portfolio of innovative regenerative products that support patients across the continuum of care.';

describe('about section', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;

  const widgetModule = () => site.apos.modules['about-widget'];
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
  const aboutWidget = async () => (await draftHome()).main?.items
    ?.find((item) => item.type === 'about');
  const homeHtml = async () => {
    const response = await fetch(`${site.url}/`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const sectionHtml = async () => {
    const html = await homeHtml();
    const start = html.indexOf('<section class="s-about');
    assert.ok(start !== -1, 'the page has an about section');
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
      assert.ok(widgetModule(), 'the about-widget module is active');
      assert.equal(widgetModule().options.label, 'About');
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

      const body = field(schema, 'body');
      assert.equal(body.type, 'string');
      assert.equal(body.textarea, true);

      const cta = field(schema, 'cta');
      assert.equal(cta.type, 'object');
      assert.ok(field(cta.fields, 'label'), 'the cta has a label');
      assert.ok(field(cta.fields, 'url'), 'the cta has a url');
      assert.equal(field(cta.fields, 'newTab').def, false);
      assert.equal(field(cta.fields, 'showArrow').def, true);

      const watermark = field(schema, '_watermark');
      assert.equal(watermark.type, 'relationship');
      assert.equal(watermark.withType, '@apostrophecms/image');
      assert.equal(watermark.max, 1);

      const anchor = field(schema, 'anchor');
      assert.equal(anchor.type, 'string');
      assert.equal(anchor.max, 80);
    });

    it('is allowed in the home page main area', () => {
      const schema = site.apos.modules['@apostrophecms/home-page'].schema;
      const main = field(schema, 'main');

      assert.ok(main.options.widgets.about, 'the main area offers the about section');
    });
  });

  describe('seed', () => {
    it('puts the about section eighth in the published home page area', async () => {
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
      assert.equal(home.main.items[6].type, 'careers');
      assert.equal(home.main.items[7].type, 'about');
      assert.equal(
        home.main.items.filter(({ type }) => type === 'about').length,
        1
      );
    });

    it('fills the Figma copy, the logo-mark watermark and the button without an arrow', async () => {
      const widget = await aboutWidget();

      assert.equal(widget.eyebrow, 'About');
      assert.equal(widget.title, 'Organogenesis');
      assert.equal(widget.body, BODY);
      assert.equal(widget.cta.label, 'Learn more');
      // Q-11: the button goes to the Organogenesis site.
      assert.equal(widget.cta.url, 'https://www.organogenesis.com/');
      assert.equal(widget.cta.showArrow, false);
      assert.equal(widget._watermark[0].title, 'About logo mark');
      // The watermark is decorative, so the seed gives it no alt text.
      assert.equal(widget._watermark[0].alt, '');
    });

    it('adds no second about section when the seed runs again', async () => {
      const before = await aboutWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const about = home.main.items.filter(({ type }) => type === 'about');

      assert.equal(about.length, 1);
      assert.equal(about[0]._id, before._id);
    });
  });

  describe('rendered section', () => {
    it('renders one about section with the centred white title-l-wide heading', async () => {
      const section = await sectionHtml();

      assert.match(section, /^<section class="s-about section"/);
      assert.match(section, /aria-labelledby="s-about-heading-[^"]+"/);
      assert.match(section, /class="c-section-heading c-section-heading--center c-section-heading--white"/);
      assert.match(section, /class="c-section-heading__eyebrow t-eyebrow">About</);
      assert.match(section, /class="c-section-heading__title t-title-l-wide">Organogenesis</);
    });

    it('renders the body in the About lead style', async () => {
      const section = await sectionHtml();

      assert.ok(
        section.includes(`<p class="s-about__body t-lead-careers">${BODY}</p>`),
        'the body paragraph renders with the About lead style'
      );
    });

    it('renders the logo mark as a decorative watermark behind the text', async () => {
      const section = await sectionHtml();

      assert.match(section, /<div class="s-about__watermark" aria-hidden="true">/);
      assert.match(section, /class="c-picture"/);
      assert.match(section, /alt=""/);
    });

    it('renders the button as the yellow outline without the arrow', async () => {
      const section = await sectionHtml();

      assert.match(section, /class="s-about__cta"/);
      assert.match(section, /<a class="c-btn c-btn--outline-yellow" href="https:\/\/www\.organogenesis\.com\/"/);
      assert.match(section, /<span class="c-btn__label">Learn more<\/span>/);
      assert.doesNotMatch(section, /#arrow-right/);
    });

    it('uses the anchor field as the section id', async () => {
      const widget = await aboutWidget();
      const html = await widgetModule().output(draftReq(), {
        ...widget,
        anchor: 'about-anchor'
      }, {});

      assert.match(html, /<section class="s-about section" id="about-anchor"/);
    });

    it('renders an empty widget without the watermark, the body or the button', async () => {
      const html = await widgetModule().output(draftReq(), {
        _id: 'about-empty',
        metaType: 'widget',
        type: 'about',
        title: 'About Organogenesis'
      }, {});

      assert.match(html, /^<section class="s-about section"/);
      assert.doesNotMatch(html, /s-about__watermark/);
      assert.doesNotMatch(html, /s-about__body/);
      assert.doesNotMatch(html, /c-btn/);
    });
  });
});
