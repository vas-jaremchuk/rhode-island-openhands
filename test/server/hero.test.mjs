// Hero — Task 15. The `hero-widget` schema from reference/spec/03-backend.md §6,
// its entry in `seed/home.js`, and the section `views/widget.jsx` renders
// (reference/spec/04-frontend.md §Section layouts, Hero).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import { startApos, testDbPath } from './helpers.mjs';

const HEADING = 'Organogenesis in Rhode Island';

describe('hero widget', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;

  const heroModule = () => site.apos.modules['hero-widget'];
  const draftReq = () => site.apos.task.getReq({ mode: 'draft' });
  const field = (schema, name) => schema.find((candidate) => candidate.name === name);

  const homeHtml = async () => {
    const response = await fetch(`${site.url}/`);
    assert.equal(response.status, 200);
    return response.text();
  };

  const draftHome = () => site.apos.page.find(draftReq(), { slug: '/' }).toObject();
  const heroWidget = async () => {
    const home = await draftHome();
    return home.main?.items?.find((item) => item.type === 'hero');
  };

  before(async () => {
    site = await startApos({ db });
    await site.apos.task.invoke('site:seed');
  });

  after(async () => {
    await site.stop();
  });

  describe('schema', () => {
    it('is registered as a section widget without Apostrophe’s wrapper class', () => {
      assert.ok(heroModule(), 'the hero-widget module is active');
      assert.equal(heroModule().options.label, 'Hero');
      assert.equal(heroModule().options.className, false);
    });

    it('has the §6 fields plus the anchor every section widget gets', () => {
      const { schema } = heroModule();

      const anchor = field(schema, 'anchor');
      assert.equal(anchor.type, 'string');
      assert.equal(anchor.max, 80);

      const background = field(schema, '_background');
      assert.equal(background.type, 'relationship');
      assert.equal(background.withType, '@apostrophecms/image');
      assert.equal(background.max, 1);

      const opacity = field(schema, 'backgroundOpacity');
      assert.equal(opacity.type, 'range');
      assert.equal(opacity.min, 0);
      assert.equal(opacity.max, 100);
      assert.equal(opacity.def, 70);

      const lockup = field(schema, '_lockup');
      assert.equal(lockup.type, 'relationship');
      assert.equal(lockup.withType, '@apostrophecms/image');
      assert.equal(lockup.max, 1);
      assert.equal(lockup.required, true);

      const mobileLockup = field(schema, '_lockupMobile');
      assert.equal(mobileLockup.type, 'relationship');
      assert.equal(mobileLockup.max, 1);

      const heading = field(schema, 'srHeading');
      assert.equal(heading.type, 'string');
      assert.equal(heading.def, HEADING);
    });

    it('is allowed in the home page main area', () => {
      const schema = site.apos.modules['@apostrophecms/home-page'].schema;
      const main = field(schema, 'main');

      assert.equal(main.type, 'area');
      assert.ok(main.options.widgets.hero, 'the main area offers the hero widget');
    });
  });

  describe('seed', () => {
    it('puts one hero first in the published home page area', async () => {
      const home = await site.apos.page
        .find(site.apos.task.getAnonReq(), { slug: '/' })
        .toObject();

      assert.equal(home.main.items[0].type, 'hero');
      assert.equal(home.main.items.filter(({ type }) => type === 'hero').length, 1);
    });

    it('fills the fields and relates the three seeded images', async () => {
      const hero = await heroWidget();

      assert.equal(hero.backgroundOpacity, 70);
      assert.equal(hero.srHeading, HEADING);
      assert.equal(hero._background[0].title, 'Hero background');
      assert.equal(hero._lockup[0].title, 'Organogenesis 100-year lockup');
      assert.equal(hero._lockupMobile[0].title, 'Organogenesis 100-year lockup mobile');
    });

    it('adds no second hero when it runs again', async () => {
      const before = await heroWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const heroes = home.main.items.filter(({ type }) => type === 'hero');

      assert.equal(heroes.length, 1);
      assert.equal(heroes[0]._id, before._id);
    });
  });

  describe('rendered section', () => {
    it('renders one full-bleed hero section with the only h1, visually hidden', async () => {
      const html = await homeHtml();
      const start = html.indexOf('<section class="s-hero"');
      const end = html.indexOf('</section>', start);
      assert.ok(start !== -1 && end > start, 'the page has a hero section');

      const hero = html.slice(start, end);
      assert.equal((html.match(/<h1\b/g) || []).length, 1);
      assert.equal((hero.match(/<h1\b/g) || []).length, 1);
      assert.match(hero, new RegExp(`<h1 class="u-visually-hidden" id="s-hero-heading-[^"]+">${HEADING}</h1>`));
      assert.match(hero, /aria-labelledby="s-hero-heading-[^"]+"/);
    });

    it('renders the background eagerly and the gradient at the field opacity', async () => {
      const html = await homeHtml();
      const start = html.indexOf('<section class="s-hero"');
      const hero = html.slice(start, html.indexOf('</section>', start));

      assert.match(hero, /<div class="s-hero__media" aria-hidden="true">/);
      assert.match(hero, /class="c-picture" src="[^"]*hero-background[^"]*"/);
      assert.match(hero, /loading="eager"/);
      assert.match(hero, /fetchpriority="high"/);
      assert.match(hero, /<div class="s-hero__gradient" style="opacity: 0.7" aria-hidden="true"><\/div>/);
    });

    it('renders the mobile mark with the desktop lock-up from lg up', async () => {
      const html = await homeHtml();
      const start = html.indexOf('<section class="s-hero"');
      const hero = html.slice(start, html.indexOf('</section>', start));

      assert.match(hero, /<source media="\(min-width: 1200px\)" srcset="[^"]*hero-lockup\.svg"/);
      assert.match(hero, /<img class="s-hero__lockup-img" src="[^"]*hero-mark-375\.svg"/);
      assert.match(hero, /alt=""/);
    });

    it('uses the anchor field as the section id', async () => {
      const hero = await heroWidget();
      const html = await heroModule().output(draftReq(), {
        ...hero,
        anchor: 'hero-anchor'
      }, {});

      assert.match(html, /<section class="s-hero" id="hero-anchor"/);
    });
  });
});
