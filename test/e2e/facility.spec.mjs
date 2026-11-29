// Facility — the acceptance criteria of Task 16 at the two design widths
// (`desktop` 1440 and `mobile` 375 in playwright.config.js). The numbers come
// from reference/spec/02-design-system.md node map row 2, §Components
// `image-collage` and reference/screens/facility@1440.png / @375.png.
/* global document, getComputedStyle */
import { expect, test } from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const DESKTOP = 1200;
const TITLE = 'Rhode Island facility';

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

test.describe('facility', () => {
  test('matches the design heading, lead and video at this width', async ({ page }) => {
    await page.goto('/');

    const width = page.viewportSize().width;
    const facility = section(page, 'facility');
    await expect(facility).toHaveCount(1);

    const title = facility.locator('.c-section-heading__title');
    const lead = facility.locator('.s-facility__lead');
    const video = facility.locator('.s-facility__video .c-video-embed');

    await expect(title).toHaveText(TITLE);
    await expect(title).toHaveCSS('text-transform', 'uppercase');
    await expect(title).toHaveCSS('color', 'rgb(0, 40, 85)');
    await expect(title).toHaveCSS('font-weight', '700');
    expect(await style(title, 'font-family')).toContain('Roboto Condensed');

    const titleBox = await box(title);
    const leadBox = await box(lead);
    const videoBox = await box(video);

    expectWithin(parseFloat(await style(title, 'font-size')), width >= DESKTOP ? 62 : 38, 0.5, 'title size');
    expectWithin(parseFloat(await style(title, 'line-height')), width >= DESKTOP ? 62 : 46, 0.5, 'title line');
    expectWithin(parseFloat(await style(lead, 'font-size')), width >= DESKTOP ? 24 : 22, 0.5, 'lead size');
    expectWithin(parseFloat(await style(lead, 'line-height')), width >= DESKTOP ? 35 : 32, 0.5, 'lead line');
    await expect(lead).toHaveCSS('color', 'rgb(99, 102, 107)');
    expect(leadBox.width).toBeLessThanOrEqual(708.5);

    if (width >= DESKTOP) {
      expectWithin(parseFloat(await style(title, 'letter-spacing')), 5.06, 0.02, 'title tracking');
      expectWithin(titleBox.x + titleBox.width / 2, width / 2, 1, 'title centre');
      expect(videoBox.width).toBeGreaterThanOrEqual(1098);
      expect(videoBox.width).toBeLessThanOrEqual(1100);
    }
  });

  test('shows the five-image collage above the button without overlap', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'the collage is the desktop layout');

    await page.goto('/');

    const facility = section(page, 'facility');
    const collage = facility.locator('.s-facility__collage');
    const slots = facility.locator('.s-facility__collage-slot');
    const images = facility.locator('.s-facility__collage .c-picture');
    const button = facility.locator('.s-facility__cta .c-btn');

    await expect(collage).toBeVisible();
    await expect(slots).toHaveCount(5);
    await expect(images).toHaveCount(5);
    for (let index = 0; index < 5; index++) {
      await expect(images.nth(index)).toBeVisible();
    }

    await expect(button).toHaveText('Tour our facility');
    await expect(button).toHaveAttribute('href', 'https://www.organogenesis.com/');
    await expect(button.locator('.c-icon')).toHaveCount(1);

    const collageBox = await box(collage);
    const buttonBox = await box(button);
    expectWithin(collageBox.width, 1324, 2, 'collage width');
    expectWithin(buttonBox.height, 60, 1, 'button height');
    expect(collageBox.y + collageBox.height, 'the button follows the collage')
      .toBeLessThanOrEqual(buttonBox.y + 0.5);
  });

  test('turns the collage into a five-slide carousel on mobile', async ({ page }) => {
    test.skip(page.viewportSize().width >= DESKTOP, 'the carousel is the mobile layout');

    await page.goto('/');

    const facility = section(page, 'facility');
    const collage = facility.locator('.s-facility__collage');
    const carousel = facility.locator('.s-facility__carousel [data-carousel]');
    const slides = facility.locator('.s-facility__slide');
    const track = facility.locator('[data-carousel-track]');
    const next = facility.locator('[data-carousel-next]');
    const prev = facility.locator('[data-carousel-prev]');

    await expect(collage).toBeHidden();
    await expect(carousel).toBeVisible();
    await expect(slides).toHaveCount(5);
    await expect(next).toBeEnabled();

    const first = await box(slides.nth(0));
    expectWithin(first.width, 333, 1, 'slide width');
    expectWithin(first.height, 333, 1, 'slide height');

    await next.click();
    await expect(prev).toBeEnabled();
    await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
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
    await checkA11y(page, '.s-facility');
  });
});
