// Contact — reference/spec/03-backend.md §6 (`contact-widget`) and
// reference/spec/02-design-system.md node map row 9.
//
// The section is the contact form on the left and the Media Inquiries block on
// the right. The form posts to the `contact-form` service
// (reference/spec/03-backend.md §7); the areas of interest and the success
// message are Global settings (Q-10), so they are not widget fields.
import { anchor } from '../../lib/fields.js';

// Q-10 defaults, used until an editor fills the widget in.
const DEFAULT_TITLE = 'CONTACT US';
const DEFAULT_SUBMIT_LABEL = 'Submit';
const DEFAULT_MEDIA_HEADING = 'Media Inquiries';

export default {
  extend: '@apostrophecms/widget-type',
  options: {
    label: 'Contact',
    className: false
  },
  fields: {
    add: {
      title: {
        type: 'string',
        label: 'Title',
        required: true,
        max: 80,
        def: DEFAULT_TITLE
      },
      submitLabel: {
        type: 'string',
        label: 'Submit button label',
        max: 40,
        def: DEFAULT_SUBMIT_LABEL
      },
      mediaHeading: {
        type: 'string',
        label: 'Media heading',
        max: 80,
        def: DEFAULT_MEDIA_HEADING
      },
      mediaContact: {
        type: 'object',
        label: 'Media contact',
        help: 'The name, role and email shown under the Media Inquiries heading.',
        fields: {
          add: {
            name: {
              type: 'string',
              label: 'Name',
              max: 120
            },
            role: {
              type: 'string',
              label: 'Role',
              max: 200
            },
            email: {
              type: 'email',
              label: 'Email'
            }
          }
        }
      },
      ...anchor()
    },
    group: {
      basics: {
        label: 'Contact',
        fields: [
          'title',
          'submitLabel',
          'mediaHeading',
          'mediaContact',
          'anchor'
        ]
      }
    }
  },
  methods(self) {
    return {
      // The Global Contact group is read on the server: `areas` fills the
      // "Area of interest" select and `successMessage` is the text the status
      // region shows. The redirect of the no-JavaScript form carries the
      // outcome in the query string (`?sent=1` / `?error=1`), which is read
      // here too because a widget template does not see `req.query`
      // (reference/spec/03-backend.md §7 step 6).
      async load(req, widgets) {
        const settings = await self.apos.modules['@apostrophecms/global']
          .getContactSettings(req);
        const status = req.query?.sent === '1'
          ? 'sent'
          : (req.query?.error === '1' ? 'error' : null);
        for (const widget of widgets) {
          widget.contactAreas = settings.areas;
          widget.contactSuccessMessage = settings.successMessage;
          widget.contactStatus = status;
        }
      }
    };
  }
};
