// The assembled home page — reference/spec/03-backend.md §3 and §6, and
// reference/spec/02-design-system.md node map (Figma order). `site:seed` must
// produce the nine sections in order, each with its anchor, and the Q-11 / Q-12
// link and video defaults.
import assert from 'node:assert/strict';
import {
  after, before, describe, it
} from 'mocha';
import homeSections from '../../modules/site/seed/home.js';
import { startApos, testDbPath } from './helpers.mjs';

const ORGANOGENESIS = 'https://www.organogenesis.com/';
const VIDEO = 'https://www.youtube.com/watch?v=YqP8s2M4xig';

// Figma node map rows 1–9, as the widget types (plus the `feature-section`
// variant that names the second section) appear in the home page `main` area.
const EXPECTED = [
  {
    type: 'hero',
    // The hero is not one of the linked sections; the anchor field is empty.
    anchor: ''
  },
  {
    type: 'feature-section',
    variant: 'collage',
    name: 'facility',
    anchor: 'facility'
  },
  {
    type: 'impact',
    name: 'impact',
    anchor: 'impact'
  },
  {
    type: 'community-feed',
    name: 'community',
    anchor: 'community'
  },
  {
    type: 'feature-section',
    variant: 'partners',
    name: 'education',
    anchor: 'education'
  },
  {
    type: 'news-feed',
    name: 'news',
    anchor: 'news'
  },
  {
    type: 'careers',
    name: 'careers',
    anchor: 'careers'
  },
  {
    type: 'about',
    name: 'about',
    anchor: 'about'
  },
  {
    type: 'contact',
    name: 'contact',
    anchor: 'contact'
  }
];

// Every `<section>` in the rendered page, in document order.
function renderedSections(html) {
  return [ ...html.matchAll(/<section\b[^>]*>/g) ].map(([ tag ]) => {
    const classes = /class="([^"]*)"/.exec(tag)?.[1] || '';
    return {
      name: classes.split(/\s+/).find((name) => /^s-[a-z]+$/.test(name)),
      id: /id="([^"]*)"/.exec(tag)?.[1]
    };
  });
}

describe('home page seed', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;

  before(async () => {
    site = await startApos({ db });
    await site.apos.task.invoke('site:seed');
  });

  after(async () => {
    await site.stop();
  });

  it('seeds the nine sections in Figma order with the feature-section variants', async () => {
    const home = await site.apos.page
      .find(site.apos.task.getAnonReq(), { slug: '/' })
      .toObject();
    const items = home.main.items;

    assert.deepEqual(
      items.map(({ type }) => type),
      EXPECTED.map(({ type }) => type)
    );
    assert.deepEqual(
      items.filter(({ variant }) => variant).map(({ variant }) => variant),
      [ 'collage', 'partners' ]
    );
  });

  it('gives every section below the hero its anchor', async () => {
    const home = await site.apos.page
      .find(site.apos.task.getAnonReq(), { slug: '/' })
      .toObject();
    const items = home.main.items;

    for (const [ index, expected ] of EXPECTED.entries()) {
      assert.equal(items[index].anchor || '', expected.anchor, `${expected.type} anchor`);
    }
  });

  it('points every seeded CTA at the Organogenesis site and every video at the placeholder', () => {
    const urls = homeSections
      .map(({ cta }) => cta?.url)
      .filter(Boolean);
    assert.ok(urls.length > 0, 'the seed has CTAs');
    assert.deepEqual([ ...new Set(urls) ], [ ORGANOGENESIS ]);

    const videos = homeSections
      .map(({ video }) => video?.media)
      .filter(Boolean);
    assert.equal(videos.length, 3, 'Facility, Impact and Education have a video');
    assert.deepEqual([ ...new Set(videos) ], [ VIDEO ]);
  });

  it('renders the sections and anchors in order, and CONTACT US links to #contact', async () => {
    const html = await fetch(`${site.url}/`).then((response) => response.text());
    const sections = renderedSections(html);

    assert.deepEqual(
      sections.map(({ name }) => name),
      [ 's-hero', ...EXPECTED.slice(1).map(({ name }) => `s-${name}`) ]
    );
    for (const expected of EXPECTED.filter(({ anchor }) => anchor)) {
      const section = sections.find(({ name }) => name === `s-${expected.name}`);
      assert.equal(section.id, expected.anchor, `${expected.name} id`);
    }
    assert.match(
      html,
      /<a[^>]+href="#contact"[^>]*>[\s\S]*?CONTACT US/
    );
  });
});
