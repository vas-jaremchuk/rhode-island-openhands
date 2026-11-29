// Hero — reference/spec/03-backend.md §6 (`hero-widget`).
//
// A full-bleed photo under the brand gradient with the centred 100-year
// lock-up. The background is the page's LCP element, so the template loads it
// eagerly with `fetchpriority="high"` (reference/spec/04-frontend.md
// §Performance budget).
import { anchor } from '../../lib/fields.js';

export default {
  extend: '@apostrophecms/widget-type',
  options: {
    label: 'Hero',
    className: false
  },
  fields: {
    add: {
      ...anchor(),
      _background: {
        type: 'relationship',
        label: 'Background photo',
        help: 'Full-bleed photo behind the brand gradient.',
        withType: '@apostrophecms/image',
        max: 1
      },
      backgroundOpacity: {
        type: 'range',
        label: 'Gradient opacity',
        help: 'How strongly the brand gradient covers the photo, in percent.',
        min: 0,
        max: 100,
        step: 1,
        def: 70
      },
      _lockup: {
        type: 'relationship',
        label: 'Lock-up',
        help: 'The 100-year lock-up. Upload the SVG export.',
        withType: '@apostrophecms/image',
        max: 1,
        required: true
      },
      _lockupMobile: {
        type: 'relationship',
        label: 'Lock-up (mobile)',
        help: 'Optional artwork for narrow screens. Falls back to the lock-up above.',
        withType: '@apostrophecms/image',
        max: 1
      },
      srHeading: {
        type: 'string',
        label: 'Screen-reader heading',
        help: 'The page h1. Visually hidden; it names the page for screen readers.',
        def: 'Organogenesis in Rhode Island',
        max: 120
      }
    }
  }
};
