// Home page section widgets for `site:seed` — reference/spec/02-design-system.md
// node map (Figma order) and reference/spec/03-backend.md §6.
//
// Each entry is one widget in the home page `main` area. `images` maps a
// relationship field to the media-library title `seed/images.js` imported it
// under; every other property is a widget field. Later section Tasks append
// their entry in Figma order: hero, facility, impact, community, education,
// news, careers, about, contact.
export default [
  {
    type: 'hero',
    images: {
      _background: 'Hero background',
      _lockup: 'Organogenesis 100-year lockup',
      _lockupMobile: 'Organogenesis 100-year lockup mobile'
    },
    backgroundOpacity: 70,
    srHeading: 'Organogenesis in Rhode Island'
  },
  {
    type: 'feature-section',
    variant: 'collage',
    eyebrow: 'About our',
    title: 'Rhode Island facility',
    lead: 'Rhode Island is a vital hub for New England\'s biomanufacturing industry, and we\'re excited to grow our presence in Smithfield.',
    cta: {
      label: 'Tour our facility',
      url: 'https://www.organogenesis.com/',
      newTab: false,
      showArrow: true
    },
    ctaPosition: 'afterMedia',
    video: {
      media: 'https://www.youtube.com/watch?v=YqP8s2M4xig',
      title: 'Tour our facility'
    },
    images: {
      // Slot order: centre, top-right, bottom-right, bottom-left, top-left
      // (reference/spec/02-design-system.md §Components `image-collage`).
      _collageImages: [
        'Facility collage: cleanroom technicians',
        'Facility collage: cleanroom equipment',
        'Facility collage: cafeteria',
        'Facility collage: manufacturing suite',
        'Facility collage: laboratory walkthrough'
      ],
      'video._poster': 'Facility video poster'
    }
  }
];
