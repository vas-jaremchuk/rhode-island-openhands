// About — the acceptance criteria of Task 22 at the two design widths
// (`desktop` 1440 and `mobile` 375 in playwright.config.js). The numbers come
// from reference/spec/02-design-system.md node map row 8, §Components
// `button--outline-yellow` and reference/screens/about@1440.png / @375.png.
/* global document, getComputedStyle */
import { expect, test } from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const DESKTOP = 1200;
const EYEBROW = 'About';
const TITLE = 'Organogenesis';
const BODY = 'Organogenesis Holdings Inc. is a leading regenerative medicine company developing, manufacturing, and commercializing advanced solutions for wound care, surgical applications, and sports medicine. We offer a comprehensive portfolio of innovative regenerative products that support patients across the continuum of care.';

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

test.describe('about', () => {
  test('renders the navy gradient with centred white text up to 874 px wide', async ({ page }) => {
    await page.goto('/');
    const width = page.viewportSize().width;
    const about = section(page, 'about');
    await expect(about).toHaveCount(1);

    // Acceptance criterion: --g-navy, a gradient from #041C2C to #002855.
    const backgroundImage = await style(about, 'background-image');
    expect(backgroundImage).toContain('rgb(4, 28, 44)');
    expect(backgroundImage).toContain('rgb(0, 40, 85)');

    const heading = about.locator('.c-section-heading');
    const body = about.locator('.s-about__body');

    // Acceptance criterion: the text is white and centred.
    await expect(heading).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(body).toHaveCSS('color', 'rgb(255, 255, 255)');
    expect(await style(heading, 'text-align')).toBe('center');
    expect(await style(body, 'text-align')).toBe('center');

    // Acceptance criterion: the body is at most 874 px wide.
    const bodyBox = await box(body);
    expect(bodyBox.width, 'the body is at most 874 px wide')
      .toBeLessThanOrEqual(874 + 0.5);
    if (width >= DESKTOP) {
      expectWithin(bodyBox.width, 874, 1, 'body width');
      expectWithin(
        bodyBox.x + bodyBox.width / 2,
        width / 2,
        1,
        'body centre'
      );
    }

    // The eyebrow and title share one heading element (node map row 8).
    await expect(about.locator('.c-section-heading__eyebrow')).toHaveText(EYEBROW);
    await expect(about.locator('.c-section-heading__title')).toHaveText(TITLE);
    await expect(body).toHaveText(BODY);
  });

  test('renders the Learn more button as a yellow outline on a transparent background', async ({ page }) => {
    await page.goto('/');
    const width = page.viewportSize().width;
    const button = section(page, 'about').locator('.c-btn');

    await expect(button).toHaveCount(1);
    await expect(button.locator('.c-btn__label')).toHaveText('Learn more');
    await expect(button).toHaveAttribute('href', 'https://www.organogenesis.com/');

    // Acceptance criterion: a 2 px rgb(255, 205, 3) border.
    expect(await button.evaluate((el) => {
      const style = getComputedStyle(el);
      return `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`;
    })).toBe('2px solid rgb(255, 205, 3)');

    // Acceptance criterion: a transparent background and white text.
    await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');

    // §Components `button--outline-yellow`: h 60 desktop / 54 mobile.
    const buttonBox = await box(button);
    expectWithin(buttonBox.height, width >= DESKTOP ? 60 : 54, 1, 'button height');

    // Node map row 8: the button has no arrow.
    await expect(button.locator('.c-icon')).toHaveCount(0);
  });

  test('puts the decorative logo mark behind the text', async ({ page }) => {
    await page.goto('/');
    const about = section(page, 'about');
    const watermark = about.locator('.s-about__watermark');
    const image = watermark.locator('img');

    await expect(watermark).toHaveAttribute('aria-hidden', 'true');
    await expect(image).toHaveAttribute('alt', '');
    expect(await style(watermark, 'pointer-events')).toBe('none');

    // Node map row 8: 314 × 415, centred.
    const watermarkBox = await box(image);
    expectWithin(watermarkBox.width, 314, 2, 'watermark width');
    expectWithin(watermarkBox.height, 415, 2, 'watermark height');
    expectWithin(
      watermarkBox.x + watermarkBox.width / 2,
      page.viewportSize().width / 2,
      1,
      'watermark centre'
    );

    // The text sits above the watermark.
    const content = await about.locator('.s-about__content').evaluate(
      (el) => getComputedStyle(el).zIndex
    );
    const mark = await watermark.evaluate((el) => getComputedStyle(el).zIndex);
    expect(Number(content)).toBeGreaterThan(Number(mark));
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
    await checkA11y(page, '.s-about');
  });
});
