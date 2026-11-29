// Impact — reference/spec/03-backend.md §6 (`impact-widget`) and
// reference/spec/02-design-system.md node map row 3.
//
// The section is the brand gradient over a photo at 70%, with the heading,
// lead, video and the four statistics of the Figma frame. The `stats` array is
// limited to four entries because the design lays them out as one row of four
// 196 px columns (reference/spec/04-frontend.md §Section layouts, Impact).
import {
  anchor, lead, sectionHeading, video
} from '../../lib/fields.js';

const STATS_MAX = 4;

export default {
  extend: '@apostrophecms/widget-type',
  options: {
    label: 'Impact',
    className: false
  },
  fields: {
    add: {
      ...sectionHeading(),
      ...lead(),
      ...video(),
      stats: {
        type: 'array',
        label: 'Statistics',
        help: 'One to four headline figures with the sentence that explains each.',
        titleField: 'value',
        min: 1,
        max: STATS_MAX,
        fields: {
          add: {
            value: {
              type: 'string',
              label: 'Value',
              help: 'The headline figure, for example "$59M" or "391".',
              max: 8
            },
            label: {
              type: 'string',
              label: 'Label',
              help: 'What the figure measures, for example "in annual statewide economic output".',
              max: 60
            }
          }
        }
      },
      _background: {
        type: 'relationship',
        label: 'Background photo',
        help: 'Full-bleed photo behind the brand gradient.',
        withType: '@apostrophecms/image',
        max: 1
      },
      ...anchor()
    }
  }
};
