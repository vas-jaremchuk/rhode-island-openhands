// About — reference/spec/03-backend.md §6 (`about-widget`) and
// reference/spec/02-design-system.md node map row 8.
//
// The section is the navy gradient with a centred heading, body and
// yellow-outline button over a decorative logo-mark watermark. The background
// is the `--g-navy` token, so there is no background image field.
import {
  anchor, cta, sectionHeading
} from '../../lib/fields.js';

export default {
  extend: '@apostrophecms/widget-type',
  options: {
    label: 'About',
    className: false
  },
  fields: {
    add: {
      ...sectionHeading(),
      body: {
        type: 'string',
        label: 'Body',
        help: 'The paragraph under the heading.',
        textarea: true
      },
      ...cta(),
      _watermark: {
        type: 'relationship',
        label: 'Watermark',
        help: 'The decorative logo mark behind the text. Its alt text is ignored.',
        withType: '@apostrophecms/image',
        max: 1
      },
      ...anchor()
    },
    group: {
      basics: {
        label: 'About',
        fields: [
          'eyebrow',
          'title',
          'headingLevel',
          'align',
          'body',
          'cta',
          '_watermark',
          'anchor'
        ]
      }
    }
  }
};
