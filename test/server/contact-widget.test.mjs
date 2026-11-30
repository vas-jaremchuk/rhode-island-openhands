// Contact — Task 23. The `contact-widget` schema from
// reference/spec/03-backend.md §6, its entry in `seed/home.js`, the Global
// settings the section reads (Q-10) and the section `views/widget.jsx` renders
// (reference/spec/04-frontend.md §Section layouts, Contact, and §7 of
// reference/spec/03-backend.md for the form).
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import {
  startApos, testDbPath
} from './helpers.mjs';

const MEDIA = {
  name: 'Cheston Turbyfill',
  role: 'VP of Corporate Communications, Organogenesis',
  email: 'communications@organo.com'
};

describe('contact section', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;

  const widgetModule = () => site.apos.modules['contact-widget'];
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
  const contactWidget = async () => (await draftHome()).main?.items
    ?.find((item) => item.type === 'contact');
  const homeHtml = async (query = '') => {
    const response = await fetch(`${site.url}/${query}`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const sectionHtml = async (query = '') => {
    const html = await homeHtml(query);
    const start = html.indexOf('<section class="s-contact');
    assert.ok(start !== -1, 'the page has a contact section');
    return html.slice(start, html.indexOf('</section>', start));
  };
  // `load` is where the Global settings and the no-JavaScript redirect land
  // (reference/spec/03-backend.md §7), so a rendered widget needs it first.
  const output = async (widget, req = draftReq()) => {
    await widgetModule().load(req, [ widget ]);
    return widgetModule().output(req, widget, {});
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
      assert.ok(widgetModule(), 'the contact-widget module is active');
      assert.equal(widgetModule().options.label, 'Contact');
      assert.equal(widgetModule().options.className, false);
    });

    it('has the §6 fields plus the anchor every section widget gets', () => {
      const { schema } = widgetModule();

      assert.equal(field(schema, 'title').type, 'string');
      assert.equal(field(schema, 'title').required, true);
      assert.equal(field(schema, 'title').def, 'CONTACT US');

      assert.equal(field(schema, 'submitLabel').type, 'string');
      assert.equal(field(schema, 'submitLabel').def, 'Submit');

      assert.equal(field(schema, 'mediaHeading').type, 'string');
      assert.equal(field(schema, 'mediaHeading').def, 'Media Inquiries');

      const media = field(schema, 'mediaContact');
      assert.equal(media.type, 'object');
      assert.equal(field(media.fields, 'name').type, 'string');
      assert.equal(field(media.fields, 'role').type, 'string');
      assert.equal(field(media.fields, 'email').type, 'email');

      const anchor = field(schema, 'anchor');
      assert.equal(anchor.type, 'string');
      assert.equal(anchor.max, 80);
    });

    it('is allowed in the home page main area', () => {
      const schema = site.apos.modules['@apostrophecms/home-page'].schema;
      const main = field(schema, 'main');

      assert.ok(main.options.widgets.contact, 'the main area offers the contact section');
    });
  });

  describe('seed', () => {
    it('puts the contact section ninth in the published home page area', async () => {
      const home = await site.apos.page
        .find(anonReq(), { slug: '/' })
        .toObject();

      assert.equal(home.main.items[0].type, 'hero');
      assert.equal(home.main.items[1].type, 'feature-section');
      assert.equal(home.main.items[2].type, 'impact');
      assert.equal(home.main.items[3].type, 'community-feed');
      assert.equal(home.main.items[4].type, 'feature-section');
      assert.equal(home.main.items[5].type, 'news-feed');
      assert.equal(home.main.items[6].type, 'careers');
      assert.equal(home.main.items[7].type, 'about');
      assert.equal(home.main.items[8].type, 'contact');
      assert.equal(
        home.main.items.filter(({ type }) => type === 'contact').length,
        1
      );
    });

    it('fills the Figma copy and the #contact anchor of the header link', async () => {
      const widget = await contactWidget();

      assert.equal(widget.title, 'CONTACT US');
      assert.equal(widget.submitLabel, 'Submit');
      assert.equal(widget.mediaHeading, 'Media Inquiries');
      assert.equal(widget.mediaContact.name, MEDIA.name);
      assert.equal(widget.mediaContact.role, MEDIA.role);
      assert.equal(widget.mediaContact.email, MEDIA.email);
      // Q-11: the header's CONTACT US link scrolls to `#contact`.
      assert.equal(widget.anchor, 'contact');
    });

    it('adds no second contact section when the seed runs again', async () => {
      const before = await contactWidget();
      await site.apos.task.invoke('site:seed');
      const home = await draftHome();
      const contact = home.main.items.filter(({ type }) => type === 'contact');

      assert.equal(contact.length, 1);
      assert.equal(contact[0]._id, before._id);
    });
  });

  describe('Global settings', () => {
    it('fills the select from the Global areas and the status from the success message', async () => {
      const widget = { ...(await contactWidget()) };
      // The seed writes Global in published mode, so the settings are read the
      // way the anonymous page render reads them.
      const req = anonReq();
      const settings = await site.apos.modules['@apostrophecms/global']
        .getContactSettings(req);

      await widgetModule().load(req, [ widget ]);

      assert.deepEqual(widget.contactAreas, settings.areas);
      assert.deepEqual(
        widget.contactAreas.map((area) => area.label),
        [ 'Option A', 'Option B', 'Option C' ]
      );
      assert.equal(widget.contactSuccessMessage, 'Thank you. We will be in touch.');
      assert.equal(widget.contactStatus, null);
    });

    it('turns the no-JavaScript redirect into the status message', async () => {
      const widget = { ...(await contactWidget()) };

      await widgetModule().load(site.apos.task.getReq({ query: { sent: '1' } }), [ widget ]);
      assert.equal(widget.contactStatus, 'sent');

      await widgetModule().load(site.apos.task.getReq({ query: { error: '1' } }), [ widget ]);
      assert.equal(widget.contactStatus, 'error');
    });
  });

  describe('rendered section', () => {
    it('renders one contact section with the anchor and the title-l-wide heading', async () => {
      const section = await sectionHtml();

      assert.match(section, /^<section class="s-contact section" id="contact"/);
      assert.match(section, /aria-labelledby="s-contact-heading-[^"]+"/);
      assert.match(section, /class="c-section-heading c-section-heading--center c-section-heading--blue"/);
      assert.match(section, /class="c-section-heading__title t-title-l-wide">CONTACT US</);
    });

    it('posts the form to the contact service, form-encoded and without native validation', async () => {
      const section = await sectionHtml();

      assert.match(section, /<form class="s-contact__form" action="\/api\/v1\/contact-form\/submit" method="post" novalidate/);
      assert.match(section, /data-contact-form/);
    });

    it('renders the three fields in Figma order with a label and a required marker', async () => {
      const section = await sectionHtml();
      const labels = [ ...section.matchAll(/<label class="c-form-field__label"[^>]*>([^<]+)<span aria-hidden="true">\*<\/span>/g) ]
        .map((match) => match[1]);

      assert.deepEqual(labels, [ 'Area of interest', 'Full name', 'Email' ]);
      assert.match(section, /<select class="c-form-field__control t-body"[^>]*name="areaOfInterest"[^>]*required aria-required="true"/);
      assert.match(section, /name="fullName" type="text"[^>]*required aria-required="true"/);
      assert.match(section, /name="email" type="email"[^>]*required aria-required="true"/);
    });

    it('fills the select with the Global areas and hides the honeypot and the render time', async () => {
      const section = await sectionHtml();

      assert.match(section, /<option value="option-a">Option A<\/option>/);
      assert.match(section, /<option value="option-b">Option B<\/option>/);
      assert.match(section, /<option value="option-c">Option C<\/option>/);
      assert.match(section, /<div class="u-visually-hidden">/);
      assert.match(section, /name="website"[^>]*tabindex="-1"/);
      assert.match(section, /<input type="hidden" name="ts" value="\d{13}" \/>/);
    });

    it('renders the Submit button and the empty live region', async () => {
      const section = await sectionHtml();

      assert.match(section, /<button class="c-btn" type="submit" data-contact-submit>/);
      assert.match(section, /<span class="c-btn__label">Submit<\/span>/);
      assert.match(section, /<p class="s-contact__status t-body" role="status" data-contact-status><\/p>/);
    });

    it('renders Media Inquiries with the yellow rule and the contact details', async () => {
      const section = await sectionHtml();

      assert.match(section, /<h3 class="s-contact__media-heading t-subhead">Media Inquiries<\/h3>/);
      assert.match(section, new RegExp(`<p class="s-contact__name t-contact-name">${MEDIA.name}</p>`));
      assert.match(section, new RegExp(`<p class="s-contact__role t-contact-role">${MEDIA.role}</p>`));
      assert.match(section, new RegExp(`<a class="s-contact__email t-contact-email" href="mailto:${MEDIA.email}">${MEDIA.email}</a>`));
    });

    it('shows the success message when the no-JavaScript form redirects to ?sent=1', async () => {
      const section = await sectionHtml('?sent=1');

      assert.match(section, /role="status" data-contact-status>Thank you\. We will be in touch\.<\/p>/);
    });

    it('shows the error message when the service redirects to ?error=1', async () => {
      const section = await sectionHtml('?error=1');

      assert.match(section, /role="status" data-contact-status>Something went wrong\. Please try again\.<\/p>/);
    });

    it('uses the anchor field as the section id', async () => {
      const widget = await contactWidget();
      const html = await output({
        ...widget,
        anchor: 'contact-anchor'
      });

      assert.match(html, /<section class="s-contact section" id="contact-anchor"/);
    });

    it('renders a widget without media or Global settings without those blocks', async () => {
      const html = await widgetModule().output(draftReq(), {
        _id: 'contact-empty',
        metaType: 'widget',
        type: 'contact',
        title: 'CONTACT US'
      }, {});

      assert.match(html, /^<section class="s-contact section"/);
      assert.match(html, /<select class="c-form-field__control t-body"[^>]*>\s*<option value="" selected><\/option>/);
      assert.doesNotMatch(html, /s-contact__media/);
      assert.doesNotMatch(html, /s-contact__divider/);
    });
  });
});
