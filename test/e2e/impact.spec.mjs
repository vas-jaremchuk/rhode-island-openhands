// Impact — the acceptance criteria of Task 17 at the two design widths
// (`desktop` 1440 and `mobile` 375 in playwright.config.js). The numbers come
// from reference/spec/02-design-system.md node map row 3, §Components `stat`
// and reference/screens/impact@1440.png / @375.png.
/* global document, getComputedStyle */
import { expect, test } from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const DESKTOP = 1200;
const TITLE = 'Making a difference';
const EYEBROW = 'How we\'re';

async function box(locator) {
  const rect = await locator.boundingBox();
  expect(rect, 'the element is laid out').not.toBeNull();
  return rect;
}

function expectWithin(actual, expected, tolerance, label) {
  expect(Math.abs(actual - expected), `${label}: ${actual} is within ${tolerance} of ${expected}`)
    .toBeLessThanOrEqual(tolerance);
}

async function style(locator, property) {
  return locator.evaluate(
    (el, name) => getComputedStyle(el).getPropertyValue(name),
    property
  );
}

// The 2 px rule is the stat's decorative `::after` pseudo-element.
function rule(locator) {
  return locator.evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    return {
      width: style.width,
      height: style.height,
      background: style.backgroundColor
    };
  });
}

test.describe('impact', () => {
  test('puts four statistics in one row of the 1100 px container at 1440', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'the one-row layout is the desktop design');

    await page.goto('/');

    const impact = section(page, 'impact');
    await expect(impact).toHaveCount(1);

    const stats = impact.locator('.s-impact__stats');
    const stat = impact.locator('.s-impact__stat');
    const values = impact.locator('.s-impact__stat-value');

    await expect(stat).toHaveCount(4);
    await expect(values).toHaveCount(4);

    const statsBox = await box(stats);
    expectWithin(statsBox.width, 1100, 1, 'stats container width');

    const boxes = [];
    for (let index = 0; index < 4; index++) {
      const value = values.nth(index);
      expect(await style(value, 'font-size')).toBe('64px');
      expect(await style(value, 'font-family')).toContain('Roboto Condensed');
      expect(await style(value, 'font-weight')).toBe('400');
      await expect(value).toHaveCSS('color', 'rgb(255, 255, 255)');

      const statBox = await box(stat.nth(index));
      expectWithin(statBox.width, 196, 0.5, `stat ${index} width`);
      boxes.push(statBox);

      const decoration = await rule(stat.nth(index));
      expect(decoration.width).toBe('196px');
      expect(decoration.height).toBe('2px');
      expect(decoration.background).toBe('rgb(255, 205, 3)');
    }

    for (let index = 1; index < 4; index++) {
      expectWithin(boxes[index].y, boxes[0].y, 1, `stat ${index} shares the row`);
      expect(boxes[index].x, `stat ${index} follows the previous`).toBeGreaterThan(boxes[index - 1].x);
    }
  });

  test('stacks the statistics in one column at 375 with 282 px rules', async ({ page }) => {
    test.skip(page.viewportSize().width >= DESKTOP, 'the stacked layout is the mobile design');

    await page.goto('/');

    const impact = section(page, 'impact');
    const stat = impact.locator('.s-impact__stat');
    const labels = impact.locator('.s-impact__stat-label');

    await expect(stat).toHaveCount(4);
    await expect(labels).toHaveCount(4);

    const boxes = [];
    for (let index = 0; index < 4; index++) {
      const statBox = await box(stat.nth(index));
      expectWithin(statBox.width, 309, 0.5, `stat ${index} width`);
      boxes.push(statBox);

      const decoration = await rule(stat.nth(index));
      expect(decoration.width).toBe('282px');
      expect(decoration.height).toBe('2px');
      expect(decoration.background).toBe('rgb(255, 205, 3)');

      expect(await style(labels.nth(index), 'font-size')).toBe('18px');
      expect(await style(labels.nth(index), 'line-height')).toBe('28px');
    }

    for (let index = 1; index < 4; index++) {
      expectWithin(boxes[index].x, boxes[0].x, 0.5, `stat ${index} shares the column`);
      expect(boxes[index].y, `stat ${index} follows the previous`).toBeGreaterThan(boxes[index - 1].y);
    }
  });

  test('renders the white title at the design size with the eyebrow above it', async ({ page }) => {
    await page.goto('/');

    const width = page.viewportSize().width;
    const impact = section(page, 'impact');
    const eyebrow = impact.locator('.c-section-heading__eyebrow');
    const title = impact.locator('.c-section-heading__title');

    await expect(eyebrow).toHaveText(EYEBROW);
    await expect(eyebrow).toHaveCSS('text-transform', 'uppercase');
    await expect(title).toHaveText(TITLE);
    await expect(title).toHaveCSS('text-transform', 'uppercase');
    await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');
    expect(await style(title, 'font-family')).toContain('Roboto Condensed');

    expectWithin(
      parseFloat(await style(title, 'font-size')),
      width >= DESKTOP ? 46 : 38,
      0.5,
      'title size'
    );

    const eyebrowBox = await box(eyebrow);
    const titleBox = await box(title);
    expect(eyebrowBox.y + eyebrowBox.height, 'the eyebrow sits above the title')
      .toBeLessThanOrEqual(titleBox.y + 0.5);
  });

  test('renders the video at the container width', async ({ page }) => {
    await page.goto('/');

    const width = page.viewportSize().width;
    const video = section(page, 'impact').locator('.s-impact__video .c-video-embed');
    const videoBox = await box(video);

    expectWithin(videoBox.width, width >= DESKTOP ? 1100 : 347, 1, 'video width');
  });

  test('has no horizontal overflow at 375, 768, 1024 and 1440', async ({ page }) => {
    for (const width of [ 375, 768, 1024, 1440 ]) {
      await page.setViewportSize({
        width,
        height: 900
      });
      await page.goto('/');
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth
      }));
      expect(overflow.scrollWidth, `no overflow at ${width}px`).toBeLessThanOrEqual(overflow.innerWidth);
    }
  });

  test('has no serious or critical axe violations', async ({ page }) => {
    await page.goto('/');
    await checkA11y(page, '.s-impact');
  });
});
