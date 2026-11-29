// Facility (collage variant) — Task 16. The `feature-section-widget` schema
// from reference/spec/03-backend.md §6, its entry in `seed/home.js`, the
// exactly-five rule and the section `views/widget.jsx` renders
// (reference/spec/04-frontend.md §Section layouts, Facility).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import {
  login, startApos, testDbPath
} from './helpers.mjs';

const TITLE = 'Rhode Island facility';
const LEAD = 'Rhode Island is a vital hub for New England\'s biomanufacturing industry, and we\'re excited to grow our presence in Smithfield.';

describe('facility section', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;
  let jar;

  const widgetModule = () => site.apos.modules['feature-section-widget'];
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
  const facilityWidget = async () => {
    const home = await draftHome();
    // Education also uses `feature-section`; the facility is the collage variant.
    return home.main?.items?.find((item) => item.type === 'feature-section' && item.variant === 'collage');
  };
  const homeHtml = async () => {
    const response = await fetch(`${site.url}/`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const sectionHtml = async () => {
    const html = await homeHtml();
    const start = html.indexOf('<section class="s-facility');
    assert.ok(start !== -1, 'the page has a facility section');
    return html.slice(start, html.indexOf('</section>', start));
  };
  // The REST route reports field errors as `data.errors`, one per field.
  const fieldError = (body, path) => (body.data?.errors || [])
    .find((error) => error.path === path);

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

    it('has the §6 fields plus the anchor every section widget gets', () => {
      const { schema } = widgetModule();

      const variant = field(schema, 'variant');
      assert.equal(variant.type, 'select');
      assert.deepEqual(
        variant.choices.map((choice) => choice.value),
        [ 'collage', 'partners' ]
      );
      assert.equal(variant.def, 'collage');

      assert.equal(field(schema, 'eyebrow').type, 'string');
      assert.equal(field(schema, 'title').required, true);
      assert.equal(field(schema, 'lead').type, 'string');

      const video = field(schema, 'video');
      assert.equal(video.type, 'object');
      assert.equal(field(video.fields, 'media').type, 'oembed');
      assert.equal(field(video.fields, 'media').required, true);
      assert.equal(field(video.fields, '_poster').withType, '@apostrophecms/image');
      assert.equal(field(video.fields, 'title').required, true);

      const cta = field(schema, 'cta');
      assert.equal(cta.type, 'object');
      assert.equal(field(cta.fields, 'label').type, 'string');
      assert.equal(field(cta.fields, 'url').type, 'url');

      const position = field(schema, 'ctaPosition');
      assert.equal(position.type, 'select');
      assert.deepEqual(
        position.choices.map((choice) => choice.value),
        [ 'afterLead', 'afterMedia' ]
      );
      assert.equal(position.def, 'afterMedia');

      const collage = field(schema, '_collageImages');
      assert.equal(collage.type, 'relationship');
      assert.equal(collage.withType, '@apostrophecms/image');
      assert.equal(collage.min, 5);
      assert.equal(collage.max, 5);
      assert.deepEqual(collage.if, { variant: 'collage' });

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
    it('puts the facility second in the published home page area', async () => {
      const home = await site.apos.page
        .find(site.apos.task.getAnonReq(), { slug: '/' })
        .toObject();

      assert.equal(home.main.items[0].type, 'hero');
      assert.equal(home.main.items[1].type, 'feature-section');
      assert.equal(
        home.main.items.filter(({ type, variant }) => type === 'feature-section' && variant === 'collage').length,
        1
      );
    });

    it('fills the Figma copy, video and button', async () => {
      const widget = await facilityWidget();

      assert.equal(widget.variant, 'collage');
      assert.equal(widget.eyebrow, 'About our');
      assert.equal(widget.title, TITLE);
      assert.equal(widget.lead, LEAD);
      assert.equal(widget.cta.label, 'Tour our facility');
      assert.equal(widget.cta.url, 'https://www.organogenesis.com/');
      assert.equal(widget.ctaPosition, 'afterMedia');
      assert.equal(widget.video.media.url, 'https://www.youtube.com/watch?v=YqP8s2M4xig');
      assert.equal(widget.video.title, 'Tour our facility');
      assert.equal(widget.video._poster[0].title, 'Facility video poster');
    });

    it('relates the five collage images in slot order', async () => {
      const widget = await facilityWidget();

      assert.deepEqual(
        widget._collageImages.map((image) => image.title),
        [
          'Facility collage: cleanroom technicians',
          'Facility collage: cleanroom equipment',
          'Facility collage: cafeteria',
          'Facility collage: manufacturing suite',
          'Facility collage: laboratory walkthrough'
        ]
      );
    });

    it('adds no second facility when the seed runs again', async () => {
      const before = await facilityWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const facilities = home.main.items
        .filter(({ type, variant }) => type === 'feature-section' && variant === 'collage');

      assert.equal(facilities.length, 1);
      assert.equal(facilities[0]._id, before._id);
    });
  });

  describe('rendered section', () => {
    it('renders one facility section with the shared heading and lead', async () => {
      const section = await sectionHtml();

      assert.match(section, /^<section class="s-facility s-facility--collage section"/);
      assert.match(section, /aria-labelledby="s-facility-heading-[^"]+"/);
      assert.match(section, /class="c-section-heading__eyebrow t-eyebrow">About our</);
      assert.match(section, new RegExp(`class="c-section-heading__title t-title-xl">${TITLE}</`));
      assert.match(section, new RegExp(`<p class="s-facility__lead t-lead">${LEAD}</p>`));
    });

    it('renders the video with the seeded poster, eagerly', async () => {
      const section = await sectionHtml();

      assert.match(section, /class="s-facility__video"/);
      assert.match(section, /class="c-video-embed" data-video-embed data-video-url="https:\/\/www\.youtube\.com\/watch\?v=YqP8s2M4xig"/);
      assert.match(section, /class="c-picture" src="[^"]*facility-video-poster[^"]*"/);
      assert.match(section, /loading="eager"/);
      assert.match(section, /fetchpriority="high"/);
    });

    it('renders five collage slots in the 1324 × 599 positions', async () => {
      const section = await sectionHtml();
      const collage = section.slice(
        section.indexOf('class="s-facility__collage"'),
        section.indexOf('class="s-facility__carousel"')
      );

      assert.equal((collage.match(/s-facility__collage-slot s-facility__collage-slot--/g) || []).length, 5);
      assert.equal((collage.match(/<img /g) || []).length, 5);

      const slot = (name) => {
        const match = collage.match(new RegExp(
          `s-facility__collage-slot--${name}" style="([^"]+)"`
        ));
        assert.ok(match, `the ${name} slot renders`);
        const values = {};
        for (const [ , key, value ] of match[1].matchAll(/--slot-(x|y|width|height): ([\d.]+)%/g)) {
          values[key] = Number(value);
        }
        return values;
      };
      const percent = (value, total) => (value / total) * 100;
      const within = (actual, expected, label) => {
        assert.ok(Math.abs(actual - expected) < 0.01, `${label}: ${actual} ≈ ${expected}`);
      };

      const centre = slot('centre');
      within(centre.x, percent(307, 1324), 'centre x');
      within(centre.y, 0, 'centre y');
      within(centre.width, percent(647, 1324), 'centre width');
      within(centre.height, 100, 'centre height');

      const topLeft = slot('top-left');
      within(topLeft.x, percent(80, 1324), 'top-left x');
      within(topLeft.y, percent(85, 599), 'top-left y');
      within(topLeft.width, percent(194, 1324), 'top-left width');
      within(topLeft.height, percent(194, 599), 'top-left height');

      const topRight = slot('top-right');
      within(topRight.x, percent(1015, 1324), 'top-right x');
      within(topRight.y, percent(25, 599), 'top-right y');
      within(topRight.width, percent(309, 1324), 'top-right width');
      within(topRight.height, percent(309, 599), 'top-right height');

      const bottomLeft = slot('bottom-left');
      within(bottomLeft.x, 0, 'bottom-left x');
      within(bottomLeft.y, percent(327, 599), 'bottom-left y');
      within(bottomLeft.width, percent(242, 1324), 'bottom-left width');
      within(bottomLeft.height, percent(242, 599), 'bottom-left height');

      const bottomRight = slot('bottom-right');
      within(bottomRight.x, percent(1042, 1324), 'bottom-right x');
      within(bottomRight.y, percent(370, 599), 'bottom-right y');
      within(bottomRight.width, percent(199, 1324), 'bottom-right width');
      within(bottomRight.height, percent(199, 599), 'bottom-right height');
    });

    it('renders the mobile carousel with five 333 px slides', async () => {
      const section = await sectionHtml();

      assert.match(section, /class="s-facility__carousel"/);
      assert.match(section, /class="c-carousel c-carousel--mobile-only" data-carousel="mobile-only"/);
      assert.match(section, /aria-label="Rhode Island facility"/);
      assert.equal((section.match(/class="s-facility__slide"/g) || []).length, 5);
      assert.equal((section.match(/class="c-carousel__slide"/g) || []).length, 5);
    });

    it('renders the centred button after the collage with its arrow', async () => {
      const section = await sectionHtml();
      const button = section.slice(section.indexOf('class="s-facility__cta"'));

      assert.match(button, /<a class="c-btn c-btn--solid" href="https:\/\/www\.organogenesis\.com\/"/);
      assert.match(button, /<span class="c-btn__label">Tour our facility<\/span>/);
      assert.match(button, /#arrow-right/);
      assert.ok(
        section.indexOf('class="s-facility__collage"') < section.indexOf('class="s-facility__cta"'),
        'the button follows the collage'
      );
    });

    it('uses the anchor field as the section id', async () => {
      const widget = await facilityWidget();
      const html = await widgetModule().output(draftReq(), {
        ...widget,
        anchor: 'facility-anchor'
      }, {});

      assert.match(html, /<section class="s-facility s-facility--collage section" id="facility-anchor"/);
    });
  });

  describe('collage count', () => {
    const patchHome = async (collageImages) => {
      const home = await draftHome();
      const main = structuredClone(home.main);
      const item = main.items.find(({ type, variant }) => type === 'feature-section' && variant === 'collage');
      item._collageImages = collageImages(item._collageImages);
      return jar.patch(`/api/v1/@apostrophecms/page/${encodeURIComponent(home._id)}`, { main });
    };

    it('fails a save with four images and reports the field', async () => {
      const response = await patchHome((images) => images.slice(0, 4));
      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(fieldError(body, 'main.1._collageImages')?.name, 'min');
    });

    it('fails a save with six images and reports the field', async () => {
      const response = await patchHome((images) => [ ...images, images[0] ]);
      const body = await response.json();

      // Apostrophe's relationship converter enforces `max` itself and nests the
      // error under the area, so the path is relative to `main` here.
      assert.equal(response.status, 400);
      assert.match(JSON.stringify(body), /_collageImages/);
    });

    it('keeps the five seeded images after a rejected save', async () => {
      const widget = await facilityWidget();

      assert.equal(widget._collageImages.length, 5);
    });

    it('saves five images', async () => {
      const response = await patchHome((images) => images);

      assert.equal(response.status, 200);
      const saved = await response.json();
      const item = saved.main.items.find(({ type, variant }) => type === 'feature-section' && variant === 'collage');
      assert.equal(item._collageImages.length, 5);
    });
  });
});
