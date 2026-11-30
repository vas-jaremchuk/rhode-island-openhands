// Careers — reference/spec/03-backend.md §6 (`careers-widget`) and
// reference/spec/02-design-system.md node map row 7.
//
// The section is a text column with the heading, body and button on one side
// and a square photo on the other. `imagePosition` chooses the side; the design
// puts the image on the right.
import {
  anchor, cta, sectionHeading
} from '../../lib/fields.js';

export default {
  extend: '@apostrophecms/widget-type',
  options: {
    label: 'Careers',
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
      _image: {
        type: 'relationship',
        label: 'Image',
        help: 'The square photo beside the text.',
        withType: '@apostrophecms/image',
        max: 1
      },
      imagePosition: {
        type: 'select',
        label: 'Image position',
        help: 'Which side the image sits on at the desktop design.',
        choices: [
          {
            label: 'Right',
            value: 'right'
          },
          {
            label: 'Left',
            value: 'left'
          }
        ],
        def: 'right'
      },
      ...cta(),
      ...anchor()
    },
    group: {
      basics: {
        label: 'Careers',
        fields: [
          'eyebrow',
          'title',
          'headingLevel',
          'align',
          'body',
          '_image',
          'imagePosition',
          'cta',
          'anchor'
        ]
      }
    }
  }
};
