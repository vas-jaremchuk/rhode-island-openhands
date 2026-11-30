// Careers — Task 21. The `careers-widget` schema from
// reference/spec/03-backend.md §6, its entry in `seed/home.js` and the section
// `views/widget.jsx` renders (reference/spec/04-frontend.md §Section layouts,
// Careers).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import {
  startApos, testDbPath
} from './helpers.mjs';

const BODY = 'We\'re looking for top talent in Smithfield to join our mission. Explore career opportunities and be part of the future of regenerative medicine.';
const IMAGE_ALT = 'A scientist in a white coat and blue gloves looks through a microscope in a laboratory';

describe('careers section', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;

  const widgetModule = () => site.apos.modules['careers-widget'];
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
  const careersWidget = async () => (await draftHome()).main?.items
    ?.find((item) => item.type === 'careers');
  const homeHtml = async () => {
    const response = await fetch(`${site.url}/`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const sectionHtml = async () => {
    const html = await homeHtml();
    const start = html.indexOf('<section class="s-careers');
    assert.ok(start !== -1, 'the page has a careers section');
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
      assert.ok(widgetModule(), 'the careers-widget module is active');
      assert.equal(widgetModule().options.label, 'Careers');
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

      const image = field(schema, '_image');
      assert.equal(image.type, 'relationship');
      assert.equal(image.withType, '@apostrophecms/image');
      assert.equal(image.max, 1);

      const imagePosition = field(schema, 'imagePosition');
      assert.equal(imagePosition.type, 'select');
      assert.deepEqual(
        imagePosition.choices.map((choice) => choice.value),
        [ 'right', 'left' ]
      );
      assert.equal(imagePosition.def, 'right');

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

      assert.ok(main.options.widgets.careers, 'the main area offers the careers section');
    });
  });

  describe('seed', () => {
    it('puts the careers section seventh in the published home page area', async () => {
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
      assert.equal(
        home.main.items.filter(({ type }) => type === 'careers').length,
        1
      );
    });

    it('fills the Figma copy, the image on the right and the button without an arrow', async () => {
      const widget = await careersWidget();

      assert.equal(widget.eyebrow, 'Join our');
      assert.equal(widget.title, 'team');
      assert.equal(widget.body, BODY);
      assert.equal(widget.imagePosition, 'right');
      assert.equal(widget.cta.label, 'Browse careers');
      // Q-11: the button goes to the Organogenesis site.
      assert.equal(widget.cta.url, 'https://www.organogenesis.com/');
      assert.equal(widget.cta.showArrow, false);
      assert.equal(widget._image[0].title, 'Careers image');
      assert.equal(widget._image[0].alt, IMAGE_ALT);
    });

    it('adds no second careers section when the seed runs again', async () => {
      const before = await careersWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const careers = home.main.items.filter(({ type }) => type === 'careers');

      assert.equal(careers.length, 1);
      assert.equal(careers[0]._id, before._id);
    });
  });

  describe('rendered section', () => {
    it('renders one careers section with the centred title-l heading', async () => {
      const section = await sectionHtml();

      assert.match(section, /^<section class="s-careers section"/);
      assert.match(section, /aria-labelledby="s-careers-heading-[^"]+"/);
      assert.match(section, /class="c-section-heading c-section-heading--center c-section-heading--blue"/);
      assert.match(section, /class="c-section-heading__eyebrow t-eyebrow">Join our</);
      assert.match(section, /class="c-section-heading__title t-title-l">team</);
    });

    it('renders the body in the Careers lead style', async () => {
      const section = await sectionHtml();

      assert.ok(
        section.includes(`<p class="s-careers__body t-lead-careers">${BODY}</p>`),
        'the body paragraph renders with the Careers lead style'
      );
    });

    it('renders the 535 px image beside the text with its alt text', async () => {
      const section = await sectionHtml();

      assert.match(section, /<div class="s-careers__media">/);
      assert.match(section, /class="c-picture"/);
      assert.match(section, new RegExp(`alt="${IMAGE_ALT}"`));
    });

    it('renders the button without the arrow', async () => {
      const section = await sectionHtml();

      assert.match(section, /class="s-careers__cta"/);
      assert.match(section, /<a class="c-btn c-btn--solid" href="https:\/\/www\.organogenesis\.com\/"/);
      assert.match(section, /<span class="c-btn__label">Browse careers<\/span>/);
      assert.doesNotMatch(section, /#arrow-right/);
    });

    it('leaves the image on the right by default', async () => {
      const section = await sectionHtml();

      assert.doesNotMatch(section, /s-careers--image-left/);
    });

    it('puts the image on the left when imagePosition is left', async () => {
      const widget = await careersWidget();
      const html = await widgetModule().output(draftReq(), {
        ...widget,
        imagePosition: 'left'
      }, {});

      assert.match(html, /^<section class="s-careers s-careers--image-left section"/);
    });

    it('uses the anchor field as the section id', async () => {
      const widget = await careersWidget();
      const html = await widgetModule().output(draftReq(), {
        ...widget,
        anchor: 'careers-anchor'
      }, {});

      assert.match(html, /<section class="s-careers section" id="careers-anchor"/);
    });

    it('renders an empty widget without the image or the button', async () => {
      const html = await widgetModule().output(draftReq(), {
        _id: 'careers-empty',
        metaType: 'widget',
        type: 'careers',
        title: 'Join our team'
      }, {});

      assert.match(html, /^<section class="s-careers section"/);
      assert.doesNotMatch(html, /s-careers__media/);
      assert.doesNotMatch(html, /s-careers__body/);
      assert.doesNotMatch(html, /c-btn/);
    });
  });
});
