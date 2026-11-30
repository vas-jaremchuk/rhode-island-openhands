// Education (partners variant) — Task 19. The `feature-section-widget` schema
// from reference/spec/03-backend.md §6, its entry in `seed/home.js`, the
// `_partners` relationship order and the section `views/widget.jsx` renders
// (reference/spec/04-frontend.md §Section layouts, Education).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import {
  login, startApos, testDbPath
} from './helpers.mjs';

const TITLE = 'Education connects';
const LEAD = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
const PARTNERS = [
  'Brown University',
  'University of Rhode Island',
  'Rhode Island College',
  'Community College of Rhode Island',
  'Providence College'
];

describe('education section', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;
  let jar;

  const widgetModule = () => site.apos.modules['feature-section-widget'];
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
  const educationWidget = async () => (await draftHome()).main?.items
    ?.find((item) => item.type === 'feature-section' && item.variant === 'partners');
  const homeHtml = async () => {
    const response = await fetch(`${site.url}/`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const sectionHtml = async () => {
    const html = await homeHtml();
    const start = html.indexOf('<section class="s-education');
    assert.ok(start !== -1, 'the page has an education section');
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
      assert.ok(widgetModule(), 'the feature-section-widget module is active');
      assert.equal(widgetModule().options.label, 'Feature section');
      assert.equal(widgetModule().options.className, false);
    });

    it('adds the partners fields and the theme to the §6 fields', () => {
      const { schema } = widgetModule();

      const heading = field(schema, 'partnersHeading');
      assert.equal(heading.type, 'string');
      assert.equal(heading.max, 80);
      assert.deepEqual(heading.if, { variant: 'partners' });

      const partners = field(schema, '_partners');
      assert.equal(partners.type, 'relationship');
      assert.equal(partners.withType, 'college-partner');
      assert.equal(partners.max, 8);
      assert.deepEqual(partners.if, { variant: 'partners' });

      const theme = field(schema, 'theme');
      assert.equal(theme.type, 'select');
      assert.deepEqual(
        theme.choices.map((choice) => choice.value),
        [ 'light', 'surface' ]
      );
      assert.equal(theme.def, 'light');

      const anchor = field(schema, 'anchor');
      assert.equal(anchor.type, 'string');
      assert.equal(anchor.max, 80);
    });

    it('is allowed in the home page main area', () => {
      const schema = site.apos.modules['@apostrophecms/home-page'].schema;
      const main = field(schema, 'main');

      assert.ok(main.options.widgets['feature-section'], 'the main area offers the feature section');
    });
  });

  describe('seed', () => {
    it('puts the education widget fifth in the published home page area', async () => {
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
      assert.equal(
        home.main.items.filter(({ type, variant }) => type === 'feature-section' && variant === 'partners').length,
        1
      );
    });

    it('fills the Figma copy, the button after the lead and the surface theme', async () => {
      const widget = await educationWidget();

      assert.equal(widget.variant, 'partners');
      assert.equal(widget.theme, 'surface');
      assert.equal(widget.eyebrow, 'Where');
      assert.equal(widget.title, TITLE);
      assert.equal(widget.lead, LEAD);
      assert.equal(widget.cta.label, 'Learn about our partnerships');
      assert.equal(widget.cta.url, 'https://www.organogenesis.com/');
      assert.equal(widget.ctaPosition, 'afterLead');
      assert.equal(widget.partnersHeading, 'Our college partnerships');
      assert.equal(widget.video.media.url, 'https://www.youtube.com/watch?v=YqP8s2M4xig');
      assert.equal(widget.video.title, 'Our college partnerships');
      assert.equal(widget.video._poster[0].title, 'Education video poster');
    });

    it('relates the five college partners in logo-strip order', async () => {
      const widget = await educationWidget();

      assert.deepEqual(widget._partners.map((partner) => partner.title), PARTNERS);
      for (const partner of widget._partners) {
        assert.equal(partner._logo?.length, 1, `${partner.title} has its logo`);
        assert.equal(partner._logo[0].alt, partner.title, 'the logo alt is the partner name');
      }
    });

    it('adds no second education widget when the seed runs again', async () => {
      const before = await educationWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const educations = home.main.items
        .filter(({ type, variant }) => type === 'feature-section' && variant === 'partners');

      assert.equal(educations.length, 1);
      assert.equal(educations[0]._id, before._id);
    });
  });

  describe('rendered section', () => {
    it('renders one education section on the surface theme', async () => {
      const section = await sectionHtml();

      assert.match(section, /^<section class="s-education s-education--partners section" id="education" data-theme="surface"/);
      assert.match(section, /aria-labelledby="s-education-heading-[^"]+"/);
      assert.match(section, /class="c-section-heading__eyebrow t-eyebrow">Where</);
      assert.match(section, new RegExp(`class="c-section-heading__title t-title-xl">${TITLE}<`));
      assert.match(section, new RegExp(`<p class="s-education__lead t-lead">${LEAD}</p>`));
    });

    it('renders the button between the lead and the video', async () => {
      const section = await sectionHtml();
      const lead = section.indexOf('class="s-education__lead');
      const cta = section.indexOf('class="s-education__cta"');
      const video = section.indexOf('class="s-education__video"');

      assert.ok(lead !== -1 && cta !== -1 && video !== -1, 'lead, button and video render');
      assert.ok(lead < cta && cta < video, 'the button sits between the lead and the video');
      assert.match(section, /<a class="c-btn c-btn--solid" href="https:\/\/www\.organogenesis\.com\/"/);
      assert.match(section, /<span class="c-btn__label">Learn about our partnerships<\/span>/);
      assert.match(section, /#arrow-right/);
    });

    it('renders the partners heading and the five logos in editor order', async () => {
      const section = await sectionHtml();
      const heading = section.indexOf('class="s-education__partners-heading t-eyebrow">Our college partnerships</h3>');
      const logos = section.indexOf('class="s-education__logos"');
      const alts = PARTNERS.map((title) => section.indexOf(`alt="${title}"`));

      assert.ok(heading !== -1, 'the partners heading renders');
      assert.ok(logos !== -1, 'the logo strip renders');
      assert.ok(heading < logos, 'the heading sits above the strip');
      assert.ok(alts.every((position) => position !== -1), 'every partner logo renders');
      assert.ok(
        alts.every((position, index) => index === 0 || alts[index - 1] < position),
        'the logos follow the relationship order'
      );
      assert.equal((section.match(/class="s-education__logo"/g) || []).length, 5);
      assert.equal((section.match(/class="s-education__logo-link" href="https:\/\/www\.organogenesis\.com\/"/g) || []).length, 5);
    });

    it('does not render the collage or its carousel in the partners variant', async () => {
      const section = await sectionHtml();

      assert.doesNotMatch(section, /s-education__collage/);
      assert.doesNotMatch(section, /c-carousel/);
    });

    it('uses the anchor field as the section id', async () => {
      const widget = await educationWidget();
      const html = await widgetModule().output(draftReq(), {
        ...widget,
        anchor: 'education-anchor'
      }, {});

      assert.match(html, /<section class="s-education s-education--partners section" id="education-anchor"/);
    });

    it('uses the partner title as the logo alt, not the image alt', async () => {
      const widget = await educationWidget();
      const patched = structuredClone(widget);
      patched._partners[0]._logo[0].alt = 'A generic logo';
      const html = await widgetModule().output(draftReq(), patched, {});

      assert.match(html, /alt="Brown University"/);
      assert.doesNotMatch(html, /alt="A generic logo"/);
    });

    it('renders a plain logo for a partner without a url', async () => {
      const widget = await educationWidget();
      const patched = structuredClone(widget);
      patched._partners = [
        {
          ...patched._partners[0],
          url: ''
        }
      ];
      const html = await widgetModule().output(draftReq(), patched, {});

      assert.doesNotMatch(html, /s-education__logo-link/);
      assert.match(html, /alt="Brown University"/);
    });
  });

  describe('editor order', () => {
    it('follows a reordered _partners relationship', async () => {
      const home = await draftHome();
      const main = structuredClone(home.main);
      const item = main.items
        .find(({ type, variant }) => type === 'feature-section' && variant === 'partners');
      item._partners = [ ...item._partners ].reverse();

      const response = await jar.patch(
        `/api/v1/@apostrophecms/page/${encodeURIComponent(home._id)}`,
        { main }
      );
      assert.equal(response.status, 200);
      const saved = await response.json();
      const savedItem = saved.main.items
        .find(({ type, variant }) => type === 'feature-section' && variant === 'partners');

      const html = await widgetModule().output(draftReq(), savedItem, {});
      const positions = [ ...PARTNERS ].reverse()
        .map((title) => html.indexOf(`alt="${title}"`));

      assert.ok(
        positions.every((position) => position !== -1),
        'every logo still renders'
      );
      assert.ok(
        positions.every((position, index) => index === 0 ||
          positions[index - 1] < position),
        'the logos follow the new editor order'
      );
    });
  });
});
