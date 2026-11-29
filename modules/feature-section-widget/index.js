// Facility (collage) and Education (partners) — reference/spec/03-backend.md §6
// (`feature-section-widget`) and reference/spec/02-design-system.md node map
// rows 2 and 5.
import {
  anchor, cta, lead, sectionHeading, video
} from '../../lib/fields.js';

// The collage is exactly five images (reference/spec/03-backend.md §6).
// Apostrophe's relationship field only launders `min` / `max` on the server
// (node_modules/apostrophe/modules/@apostrophecms/schema/lib/addFieldTypes.js),
// so the rule is enforced in `handlers` when the page is saved.
const COLLAGE_IMAGES = 5;

// The partners strip takes at most eight logos (reference/spec/03-backend.md §6).
const PARTNERS_MAX = 8;

export default {
  extend: '@apostrophecms/widget-type',
  options: {
    label: 'Feature section',
    className: false
  },
  fields: {
    add: {
      variant: {
        type: 'select',
        label: 'Variant',
        choices: [
          {
            label: 'Collage',
            value: 'collage'
          },
          {
            label: 'Partners',
            value: 'partners'
          }
        ],
        def: 'collage'
      },
      ...sectionHeading(),
      ...lead(),
      ...video(),
      ...cta(),
      ctaPosition: {
        type: 'select',
        label: 'Button position',
        choices: [
          {
            label: 'After the lead',
            value: 'afterLead'
          },
          {
            label: 'After the media',
            value: 'afterMedia'
          }
        ],
        def: 'afterMedia'
      },
      theme: {
        type: 'select',
        label: 'Theme',
        help: 'Section background. The collage design is white; the partners design is the light grey surface.',
        choices: [
          {
            label: 'White',
            value: 'light'
          },
          {
            label: 'Light grey',
            value: 'surface'
          }
        ],
        def: 'light'
      },
      partnersHeading: {
        type: 'string',
        label: 'Partners heading',
        help: 'The line above the logo strip, for example "Our college partnerships".',
        max: 80,
        if: { variant: 'partners' }
      },
      _partners: {
        type: 'relationship',
        label: 'College partners',
        help: 'Up to eight partners. The order here is the order of the logo strip.',
        withType: 'college-partner',
        // The strip needs each partner's logo. A relationship is joined without
        // the related piece's own relationships unless it names them here
        // (`schema.relate` passes `relationships: false` otherwise).
        withRelationships: [ '_logo' ],
        max: PARTNERS_MAX,
        if: { variant: 'partners' }
      },
      _collageImages: {
        type: 'relationship',
        label: 'Collage images',
        help: 'Exactly five images, in slot order: centre, top-right, bottom-right, bottom-left, top-left.',
        withType: '@apostrophecms/image',
        min: COLLAGE_IMAGES,
        max: COLLAGE_IMAGES,
        if: { variant: 'collage' }
      },
      ...anchor()
    }
  },
  handlers(self) {
    return {
      '@apostrophecms/doc-type:beforeSave': {
        validateCollage(req, doc) {
          // The one-page site keeps its widgets in the home page `main` area.
          const items = doc?.main?.items;
          if (!Array.isArray(items)) {
            return;
          }
          const errors = [];
          items.forEach((item, index) => {
            if (item?.type !== self.name || item.variant === 'partners') {
              return;
            }
            // Prefer the joined relationship; a document read without joins
            // still carries the stored ids.
            const images = item._collageImages?.length
              ? item._collageImages
              : item.collageImagesIds;
            const count = Array.isArray(images) ? images.length : 0;
            if (count === COLLAGE_IMAGES) {
              return;
            }
            errors.push({
              name: count < COLLAGE_IMAGES ? 'min' : 'max',
              path: `main.${index}._collageImages`,
              message: `Choose exactly ${COLLAGE_IMAGES} collage images.`
            });
          });
          if (errors.length) {
            throw self.apos.error('invalid', { errors });
          }
        }
      }
    };
  }
};
