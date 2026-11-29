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
  }
];
