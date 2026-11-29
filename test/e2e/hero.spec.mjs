// Hero — the acceptance criteria of Task 15 at the two design widths
// (`desktop` 1440 and `mobile` 375 in playwright.config.js). The numbers come
// from reference/spec/02-design-system.md node map row 1 and §Layout, measured
// from reference/screens/hero@1440.png (1440 × 617) and hero@375.png (375 ×
// 276, the 226 px section below the 50 px bar).
/* global getComputedStyle */
import { expect, test } from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const DESKTOP = 1200;
const MOBILE_BAR = 50;
const HEADING = 'Organogenesis in Rhode Island';

async function box(locator) {
  const rect = await locator.boundingBox();
  expect(rect, 'the element is laid out').not.toBeNull();
  return rect;
}

function expectWithin(actual, expected, tolerance, label) {
  expect(Math.abs(actual - expected), `${label}: ${actual} is within ${tolerance}px of ${expected}`)
    .toBeLessThanOrEqual(tolerance);
}

test.describe('hero', () => {
  test('matches the design frame and lock-up at this width', async ({ page }) => {
    await page.goto('/');

    const width = page.viewportSize().width;
    const hero = section(page, 'hero');
    await expect(hero).toHaveCount(1);

    const frame = await box(hero);
    const lockup = await box(hero.locator('.s-hero__lockup-img'));

    if (width >= DESKTOP) {
      expectWithin(frame.height, 617, 2, 'desktop hero height');
      expectWithin(lockup.width, 411, 2, 'desktop lock-up width');
    } else {
      // The 50 px logo bar is in flow above the section at this width.
      expectWithin(frame.y, MOBILE_BAR, 2, 'mobile hero top');
      expectWithin(frame.height, 226, 2, 'mobile hero height');
      expectWithin(lockup.width, 203, 2, 'mobile mark width');
    }
    expectWithin(lockup.x + lockup.width / 2, width / 2, 2, 'lock-up centre');
  });

  test('loads the background as the LCP element', async ({ page }) => {
    await page.goto('/');
    const background = section(page, 'hero').locator('.s-hero__media img');

    await expect(background).toHaveCount(1);
    await expect(background).toHaveAttribute('loading', 'eager');
    await expect(background).toHaveAttribute('fetchpriority', 'high');
  });

  test('has one h1 inside the hero, visually hidden but announced', async ({ page }) => {
    await page.goto('/');

    const heading = page.locator('h1');
    await expect(heading).toHaveCount(1);
    await expect(section(page, 'hero').locator('h1')).toHaveCount(1);
    await expect(heading).toHaveText(HEADING);

    const style = await heading.evaluate((element) => {
      const computed = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        display: computed.display,
        visibility: computed.visibility,
        position: computed.position,
        width: rect.width,
        height: rect.height
      };
    });
    // `display: none` or `visibility: hidden` would remove the name from the
    // accessibility tree; the 1 px clipped box keeps it announced.
    expect(style.display).not.toBe('none');
    expect(style.visibility).not.toBe('hidden');
    expect(style.position).toBe('absolute');
    expect(style.width).toBeLessThanOrEqual(1);
    expect(style.height).toBeLessThanOrEqual(1);
  });

  test('has no serious or critical axe violations', async ({ page }) => {
    await page.goto('/');
    await checkA11y(page, 'section.s-hero');
  });
});
