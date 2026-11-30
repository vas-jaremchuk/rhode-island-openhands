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
    // In-page anchor for #facility links (reference/spec/03-backend.md §6).
    anchor: 'facility',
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
  },
  {
    type: 'impact',
    anchor: 'impact',
    eyebrow: 'How we\'re',
    title: 'Making a difference',
    lead: 'New England is our home, and our investment in Smithfield strengthens our ties to the region. We\'re driving economic growth, fostering collaboration, and creating exciting career opportunities in biotech, biomanufacturing, and research.',
    video: {
      media: 'https://www.youtube.com/watch?v=YqP8s2M4xig',
      title: 'Making a difference in Rhode Island'
    },
    stats: [
      {
        value: '$59M',
        label: 'in annual statewide economic output'
      },
      {
        value: '$30M',
        label: 'increase in Rhode Island\'s annual GDP'
      },
      {
        value: '$642K',
        label: 'annual boost in state tax revenue'
      },
      {
        value: '391',
        label: 'job-years created in construction & related industries'
      }
    ],
    images: {
      _background: 'Impact background',
      'video._poster': 'Impact video poster'
    }
  },
  {
    type: 'community-feed',
    anchor: 'community',
    eyebrow: 'From our',
    title: 'Community',
    // The Figma heading is left aligned; `sectionHeading()` defaults to centre.
    align: 'left',
    // The three seeded posts are the newest published ones, so `latest` shows
    // them in Figma order without pinning their ids.
    mode: 'latest',
    limit: 6
  },
  {
    type: 'feature-section',
    variant: 'partners',
    anchor: 'education',
    // Node map row 5: the Education section sits on the light grey surface.
    theme: 'surface',
    eyebrow: 'Where',
    title: 'Education connects',
    // Q-3: the Figma copy is still lorem ipsum; keep it until real copy arrives.
    lead: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
    cta: {
      label: 'Learn about our partnerships',
      url: 'https://www.organogenesis.com/',
      newTab: false,
      showArrow: true
    },
    // Node map row 5: the button (2279:91) sits between the lead and the video.
    ctaPosition: 'afterLead',
    video: {
      media: 'https://www.youtube.com/watch?v=YqP8s2M4xig',
      title: 'Our college partnerships'
    },
    partnersHeading: 'Our college partnerships',
    // The logo-strip order of node 2279:77, keyed by the `slug` in
    // `seed/partners.js` (the widget relationship's order is the display order).
    partners: [
      'college-partner-brown-university',
      'college-partner-university-of-rhode-island',
      'college-partner-rhode-island-college',
      'college-partner-community-college-of-rhode-island',
      'college-partner-providence-college'
    ],
    images: {
      'video._poster': 'Education video poster'
    }
  },
  {
    type: 'news-feed',
    anchor: 'news',
    eyebrow: 'The latest',
    title: 'News & events',
    // The three seeded items are the newest published ones, so `latest` shows
    // them newest first without pinning their ids (reference/screens/news@1440.png).
    mode: 'latest',
    limit: 3,
    // Q-11: every button defaults to the Organogenesis site.
    cta: {
      label: 'View all news & events',
      url: 'https://www.organogenesis.com/',
      newTab: false,
      showArrow: true
    }
  },
  {
    type: 'careers',
    anchor: 'careers',
    eyebrow: 'Join our',
    title: 'team',
    body: 'We\'re looking for top talent in Smithfield to join our mission. Explore career opportunities and be part of the future of regenerative medicine.',
    // Node map row 7: the image sits on the right and the button has no arrow.
    imagePosition: 'right',
    cta: {
      label: 'Browse careers',
      url: 'https://www.organogenesis.com/',
      newTab: false,
      showArrow: false
    },
    images: {
      _image: 'Careers image'
    }
  },
  {
    type: 'about',
    anchor: 'about',
    eyebrow: 'About',
    title: 'Organogenesis',
    body: 'Organogenesis Holdings Inc. is a leading regenerative medicine company developing, manufacturing, and commercializing advanced solutions for wound care, surgical applications, and sports medicine. We offer a comprehensive portfolio of innovative regenerative products that support patients across the continuum of care.',
    // Node map row 8: the yellow-outline button has no arrow.
    cta: {
      label: 'Learn more',
      url: 'https://www.organogenesis.com/',
      newTab: false,
      showArrow: false
    },
    images: {
      _watermark: 'About logo mark'
    }
  },
  {
    type: 'contact',
    // Node map row 9: the Figma copy, and the anchor the header's CONTACT US
    // link scrolls to (`#contact`, Q-11).
    title: 'CONTACT US',
    submitLabel: 'Submit',
    mediaHeading: 'Media Inquiries',
    mediaContact: {
      name: 'Cheston Turbyfill',
      role: 'VP of Corporate Communications, Organogenesis',
      email: 'communications@organo.com'
    },
    anchor: 'contact'
  }
];
