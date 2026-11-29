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
