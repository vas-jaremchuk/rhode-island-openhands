// Home page assembly — the acceptance criteria of Task 24 at the two design
// widths (`desktop` 1440 and `mobile` 375 in `playwright.config.js`): the nine
// Figma sections in order with their anchors, the header's CONTACT US link, a
// clean page and an axe-clean page. The video edit case proves an editor change
// reaches the published page.
import {
  expect, request, test
} from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const VIDEO_PLACEHOLDER = 'https://www.youtube.com/watch?v=YqP8s2M4xig';
const VIDEO_EDITED = 'https://www.youtube.com/watch?v=AbCdEf12345';

// Figma node map rows 1–9: the `s-*` class of each section and its anchor
// (`reference/spec/03-backend.md` §6; the hero is not a linked section).
const FIGMA_ORDER = [
  {
    name: 's-hero',
    id: null
  },
  {
    name: 's-facility',
    id: 'facility'
  },
  {
    name: 's-impact',
    id: 'impact'
  },
  {
    name: 's-community',
    id: 'community'
  },
  {
    name: 's-education',
    id: 'education'
  },
  {
    name: 's-news',
    id: 'news'
  },
  {
    name: 's-careers',
    id: 'careers'
  },
  {
    name: 's-about',
    id: 'about'
  },
  {
    name: 's-contact',
    id: 'contact'
  }
];

// Logs in through a request context separate from the browser's, so the page
// the test screenshots stays anonymous (published content, not the editor's
// draft). The context GETs `/` first because a non-GET needs the CSRF cookie.
async function adminApi(page) {
  await page.goto('/');
  const api = await request.newContext({
    baseURL: new URL(page.url()).origin
  });
  await api.get('/');
  const login = await api.post('/api/v1/@apostrophecms/login/login', {
    data: {
      username: 'admin',
      password: 'admin',
      session: true
    }
  });
  expect(login.ok(), 'the admin logs in').toBeTruthy();
  return api;
}

async function impactVideoUrl(api) {
  const response = await api.get('/api/v1/@apostrophecms/page');
  expect(response.ok(), 'the home page is readable through the API').toBeTruthy();
  const home = await response.json();
  return home.main.items.find((item) => item.type === 'impact').video.media.url;
}

// Saves the published home page with the Impact video URL replaced, the way the
// editor's save request does. Apostrophe's REST API writes the published
// document the anonymous page request serves.
async function setImpactVideoUrl(api, url) {
  const response = await api.get('/api/v1/@apostrophecms/page');
  expect(response.ok(), 'the home page is readable through the API').toBeTruthy();
  const home = await response.json();
  const main = structuredClone(home.main);
  main.items.find((item) => item.type === 'impact').video.media.url = url;

  const patch = await api.patch(
    `/api/v1/@apostrophecms/page/${encodeURIComponent(home._id)}`,
    {
      data: {
        main
      }
    }
  );
  expect(patch.ok(), 'the page patch is accepted').toBeTruthy();
}

test.describe('home page', () => {
  test('answers 200 and logs no console errors', async ({ page }) => {
    // System Chromium fetches /favicon.ico on its own and the project has no
    // icon (none in `reference/` or `fixtures/`), so that one request is
    // ignored. Every other console error, page error and 4xx/5xx response the
    // page causes fails the test.
    const isFavicon = (url) => url.endsWith('/favicon.ico');
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && !isFavicon(message.location().url)) {
        errors.push(message.text());
      }
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400 && !isFavicon(response.url())) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });

    const response = await page.goto('/');
    expect(response.status()).toBe(200);
    await page.waitForLoadState('networkidle');

    expect(errors).toEqual([]);
  });

  // The hero supplies the page's single h1 (visually hidden); axe must report
  // nothing serious or critical (reference/spec/04-frontend.md §Accessibility).
  test('has no serious or critical axe violations', async ({ page }) => {
    await page.goto('/');
    await checkA11y(page);
  });

  // Acceptance criterion: `npm run setup` on an empty database renders the nine
  // sections in Figma order. The order is the document order of the `s-*`
  // classes; each section below the hero also carries its anchor.
  test('renders the nine sections in Figma order with their anchors', async ({ page }) => {
    await page.goto('/');
    const sections = page.locator('main section');
    await expect(sections).toHaveCount(FIGMA_ORDER.length);

    const rendered = await sections.evaluateAll((elements) => elements.map((element) => ({
      name: [ ...element.classList ].find((name) => /^s-[a-z]+$/.test(name)),
      id: element.id || null
    })));
    expect(rendered).toEqual(FIGMA_ORDER);
  });

  // Q-11: CONTACT US scrolls to the on-page form instead of leaving the site.
  test('the header CONTACT US link points at #contact', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('.c-header__utility a', { hasText: 'CONTACT US' });
    await expect(link).toHaveAttribute('href', '#contact');
  });

  // Acceptance criterion: a video URL changed in the editor and published is
  // what the page uses. The edit goes through the same REST save the editor's
  // form uses; the assertion reads the anonymous page, so it proves publication.
  test('uses a video URL changed in the editor and published', async ({ page }) => {
    const api = await adminApi(page);
    let original = VIDEO_PLACEHOLDER;
    try {
      original = await impactVideoUrl(api);
      await setImpactVideoUrl(api, VIDEO_EDITED);

      // Anonymous pages are cached for five minutes (reference/spec/
      // 01-architecture.md §Caching), so a fresh URL reads the server instead of
      // this browser's cached response.
      await page.goto(`/?published=${Date.now()}`);
      await expect(section(page, 'impact').locator('[data-video-embed]'))
        .toHaveAttribute('data-video-url', VIDEO_EDITED);
    } finally {
      await setImpactVideoUrl(api, original);
      await api.dispose();
    }
  });
});

// The helper's own check, so a broken axe gate cannot pass silently.
test.describe('checkA11y', () => {
  test('fails with the axe rule id for an image without alt', async ({ page }) => {
    await page.setContent('<!doctype html><html lang="en"><body><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></body></html>');
    await expect(checkA11y(page)).rejects.toThrow(/image-alt/);
  });

  test('locates a section by its name', async ({ page }) => {
    await page.setContent('<!doctype html><html lang="en"><body><section class="s-hero">Hero</section><section class="s-impact">Impact</section></body></html>');
    await expect(section(page, 'hero')).toHaveText('Hero');
    await expect(section(page, 'impact')).toHaveCount(1);
  });
});
