// Visual regression for the assembled home page —
// reference/spec/05-sandbox-and-qa.md §Visual and reference/spec/02-design-system.md
// node map. One screenshot per section at the two design widths (`desktop`
// 1440, `mobile` 375) and the two tablet widths (`tablet` 768, `tablet-wide`
// 1024) from `playwright.visual.config.js`: nine sections × four widths = the
// 36 baselines committed beside this file.
//
// The baselines are the page's own approved state, not the Figma exports: the
// exports are the design target, and the fonts render differently, so the spec
// keeps a separate Figma overlay report for human review (05, "Visual").
import { expect, test } from '@playwright/test';

// Figma order, node map rows 1–9.
const SECTIONS = [
  'hero',
  'facility',
  'impact',
  'community',
  'education',
  'news',
  'careers',
  'about',
  'contact'
];

// Loads the page in a state that is safe to compare: fonts ready, every image
// decoded (lazy photos included) and the carousel players finished sizing their
// progress thumb. Widget players run after layout, so a screenshot taken before
// this settles would race them.
async function openHome(page) {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    for (const image of document.querySelectorAll('img[loading="lazy"]')) {
      image.loading = 'eager';
    }
  });
  await page.waitForFunction(() => [ ...document.images ]
    .every((image) => image.complete && image.naturalWidth > 0));
  await page.evaluate(() => Promise.all(
    [ ...document.images ].map((image) => image.decode?.().catch(() => {}))
  ));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [ ...document.querySelectorAll('[data-carousel-progress]') ]
    .every((thumb) => thumb.style.inlineSize));
}

test.describe('home page sections', () => {
  for (const name of SECTIONS) {
    test(`${name} matches its baseline`, async ({ page }) => {
      await openHome(page);
      await expect(page.locator(`section.s-${name}`))
        .toHaveScreenshot(`${name}.png`);
    });
  }
});
