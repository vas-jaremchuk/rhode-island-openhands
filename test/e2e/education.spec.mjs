// Education (partners variant) — the acceptance criteria of Task 19 at the two
// design widths (`desktop` 1440 and `mobile` 375 in playwright.config.js). The
// numbers come from reference/spec/02-design-system.md node map row 5,
// §Components `logo-strip` and reference/screens/education@1440.png / @375.png.
/* global document, getComputedStyle */
import { expect, test } from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const DESKTOP = 1200;
const TITLE = 'Education connects';
const LEAD = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
const PARTNERS = [
  'Brown University',
  'University of Rhode Island',
  'Rhode Island College',
  'Community College of Rhode Island',
  'Providence College'
];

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

test.describe('education', () => {
  test('matches the design background, heading and lead at this width', async ({ page }) => {
    await page.goto('/');

    const width = page.viewportSize().width;
    const education = section(page, 'education');
    await expect(education).toHaveCount(1);

    // Node map row 5: the section sits on --c-surface (#F8F8F8).
    expect(await style(education, 'background-color')).toBe('rgb(248, 248, 248)');

    const title = education.locator('.c-section-heading__title');
    const lead = education.locator('.s-education__lead');

    await expect(title).toHaveText(TITLE);
    await expect(title).toHaveCSS('text-transform', 'uppercase');
    await expect(title).toHaveCSS('color', 'rgb(0, 40, 85)');
    await expect(title).toHaveCSS('font-weight', '700');
    expect(await style(title, 'font-family')).toContain('Roboto Condensed');
    await expect(lead).toHaveText(LEAD);

    const titleBox = await box(title);
    const leadBox = await box(lead);

    expectWithin(parseFloat(await style(title, 'font-size')), width >= DESKTOP ? 62 : 38, 0.5, 'title size');
    expectWithin(parseFloat(await style(title, 'line-height')), width >= DESKTOP ? 62 : 46, 0.5, 'title line');
    expectWithin(parseFloat(await style(lead, 'font-size')), width >= DESKTOP ? 24 : 22, 0.5, 'lead size');
    expectWithin(parseFloat(await style(lead, 'line-height')), width >= DESKTOP ? 35 : 32, 0.5, 'lead line');
    await expect(lead).toHaveCSS('color', 'rgb(99, 102, 107)');
    expect(leadBox.width).toBeLessThanOrEqual(708.5);

    if (width >= DESKTOP) {
      expectWithin(parseFloat(await style(title, 'letter-spacing')), 5.06, 0.02, 'title tracking');
      expectWithin(titleBox.x + titleBox.width / 2, width / 2, 1, 'title centre');
    }
  });

  test('puts the button between the lead and the video', async ({ page }) => {
    await page.goto('/');

    const education = section(page, 'education');
    const lead = education.locator('.s-education__lead');
    const button = education.locator('.s-education__cta .c-btn');
    const video = education.locator('.s-education__video .c-video-embed');

    await expect(button).toHaveText('Learn about our partnerships');
    await expect(button).toHaveAttribute('href', 'https://www.organogenesis.com/');
    await expect(button.locator('.c-icon')).toHaveCount(1);

    const leadBox = await box(lead);
    const buttonBox = await box(button);
    const videoBox = await box(video);

    expect(leadBox.y + leadBox.height, 'the button follows the lead')
      .toBeLessThanOrEqual(buttonBox.y + 0.5);
    expect(buttonBox.y + buttonBox.height, 'the video follows the button')
      .toBeLessThanOrEqual(videoBox.y + 0.5);
  });

  test('shows five logos in editor order with 96 px gaps', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'the strip is the desktop layout');

    await page.goto('/');

    const education = section(page, 'education');
    const heading = education.locator('.s-education__partners-heading');
    const logos = education.locator('.s-education__logo');
    const links = education.locator('.s-education__logo-link');

    await expect(heading).toHaveText('Our college partnerships');
    await expect(logos).toHaveCount(5);
    await expect(links).toHaveCount(5);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute('href', 'https://www.organogenesis.com/');
    }

    const alts = await education.locator('.s-education__logo img')
      .evaluateAll((images) => images.map((image) => image.alt));
    expect(alts).toEqual(PARTNERS);

    const boxes = [];
    for (let index = 0; index < 5; index++) {
      boxes.push(await box(logos.nth(index)));
    }
    for (let index = 1; index < boxes.length; index++) {
      const gap = boxes[index].x - (boxes[index - 1].x + boxes[index - 1].width);
      expectWithin(gap, 96, 2, `gap ${index}`);
    }
    for (const logo of boxes) {
      // §Components `logo-strip`: heights 84–122 px at 1440.
      expect(logo.height).toBeGreaterThanOrEqual(84);
      expect(logo.height).toBeLessThanOrEqual(122);
    }
  });

  test('bleeds the strip past both edges with ≈50 px logos at 375', async ({ page }) => {
    test.skip(page.viewportSize().width >= DESKTOP, 'the strip is the mobile layout');

    await page.goto('/');

    const width = page.viewportSize().width;
    const education = section(page, 'education');
    const logos = education.locator('.s-education__logo');
    await expect(logos).toHaveCount(5);

    const first = await box(logos.first());
    const last = await box(logos.last());
    expect(first.x, 'the first logo starts off the left edge').toBeLessThan(0);
    expect(last.x + last.width, 'the last logo runs off the right edge').toBeGreaterThan(width);

    const image = await box(education.locator('.s-education__logo img').first());
    expectWithin(image.height, 50, 2, 'logo height');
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
    await checkA11y(page, '.s-education');
  });
});
