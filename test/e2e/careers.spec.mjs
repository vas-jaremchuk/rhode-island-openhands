// Careers — the acceptance criteria of Task 21 at the two design widths
// (`desktop` 1440 and `mobile` 375 in playwright.config.js). The numbers come
// from reference/spec/02-design-system.md node map row 7, §Typography and
// §Layout, and reference/screens/careers@1440.png / @375.png.
/* global document, getComputedStyle */
import { expect, test } from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const DESKTOP = 1200;
const EYEBROW = 'Join our';
const TITLE = 'team';
const BODY = 'We\'re looking for top talent in Smithfield to join our mission. Explore career opportunities and be part of the future of regenerative medicine.';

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

// Sets `imagePosition` on the published home page through the admin API and
// returns the value it replaced, so the test can put the seeded state back.
// Apostrophe's REST API patches the published document the page request serves,
// and the CSRF cookie comes from the page load.
async function setImagePosition(page, value) {
  await page.goto('/');
  const login = await page.request.post('/api/v1/@apostrophecms/login/login', {
    data: {
      username: 'admin',
      password: 'admin',
      session: true
    }
  });
  expect(login.ok(), 'the admin logs in').toBeTruthy();

  const response = await page.request.get('/api/v1/@apostrophecms/page');
  expect(response.ok(), 'the home page is readable through the API').toBeTruthy();
  const home = await response.json();
  expect(home.slug, 'the API returns the home page').toBe('/');

  const main = structuredClone(home.main);
  const careers = main.items.find((item) => item.type === 'careers');
  const previous = careers.imagePosition;
  careers.imagePosition = value;

  const patch = await page.request.patch(
    `/api/v1/@apostrophecms/page/${encodeURIComponent(home._id)}`,
    {
      data: {
        main
      }
    }
  );
  expect(patch.ok(), 'the page patch is accepted').toBeTruthy();
  return previous;
}

test.describe('careers', () => {
  test('puts the 535 px image on the right and the 422 px text column in the left half at 1440', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'the two-column layout is the desktop design');

    await page.goto('/');
    const careers = section(page, 'careers');
    await expect(careers).toHaveCount(1);

    const container = await box(careers.locator('.container'));
    const content = await box(careers.locator('.s-careers__content'));
    const media = careers.locator('.s-careers__media');
    const image = careers.locator('.s-careers__media img');
    const mediaBox = await box(media);
    const imageBox = await box(image);

    // Acceptance criterion: the image is 535 × 535 (±2) on the right.
    expectWithin(imageBox.width, 535, 2, 'image width');
    expectWithin(imageBox.height, 535, 2, 'image height');
    expectWithin(mediaBox.width, 535, 2, 'media column width');
    expectWithin(
      mediaBox.x + mediaBox.width,
      container.x + container.width,
      1,
      'image right edge'
    );

    // Acceptance criterion: the text column is 422 px, centred in the left
    // half, with its content centred (node map row 7: "text centred in a
    // 422px column").
    expectWithin(content.width, 422, 1, 'text column width');
    expectWithin(content.x, container.x, 1, 'text column left edge');
    expect(content.x + content.width, 'the text column stays left of the image')
      .toBeLessThan(mediaBox.x);
    expect(
      content.x + content.width / 2,
      'the text column sits in the left half of the section'
    ).toBeLessThan(page.viewportSize().width / 2);

    const heading = careers.locator('.c-section-heading');
    expect(await style(heading, 'text-align')).toBe('center');
    expect(await style(careers.locator('.s-careers__body'), 'text-align')).toBe('center');
    const buttonBox = await box(careers.locator('.c-btn'));
    expectWithin(
      buttonBox.x + buttonBox.width / 2,
      content.x + content.width / 2,
      1,
      'button centre'
    );
  });

  test('renders the Figma heading, body and button', async ({ page }) => {
    await page.goto('/');
    const width = page.viewportSize().width;
    const careers = section(page, 'careers');

    const eyebrow = careers.locator('.c-section-heading__eyebrow');
    const title = careers.locator('.c-section-heading__title');
    const body = careers.locator('.s-careers__body');

    await expect(eyebrow).toHaveText(EYEBROW);
    await expect(title).toHaveText(TITLE);
    await expect(body).toHaveText(BODY);

    // §Typography `title-l` (46 / 54 desktop, 38 / 46 mobile) with the Careers
    // tracking of 6.44 px at the 46 px title (Q-4 keeps per-section values).
    expectWithin(
      parseFloat(await style(title, 'font-size')),
      width >= DESKTOP ? 46 : 38,
      0.5,
      'title size'
    );
    expectWithin(
      parseFloat(await style(title, 'line-height')),
      width >= DESKTOP ? 54 : 46,
      0.5,
      'title line'
    );
    if (width >= DESKTOP) {
      expectWithin(parseFloat(await style(title, 'letter-spacing')), 6.44, 0.02, 'title tracking');
    }
    await expect(title).toHaveCSS('text-transform', 'uppercase');
    await expect(title).toHaveCSS('color', 'rgb(0, 40, 85)');
    expect(await style(title, 'font-family')).toContain('Roboto Condensed');

    // §Typography `lead`, Careers pair: 22 / 32 at both design widths.
    expectWithin(parseFloat(await style(body, 'font-size')), 22, 0.5, 'body size');
    expectWithin(parseFloat(await style(body, 'line-height')), 32, 0.5, 'body line');
    await expect(body).toHaveCSS('color', 'rgb(99, 102, 107)');

    // Node map row 7: the button has no arrow (Q-11 target).
    const button = careers.locator('.c-btn');
    await expect(button.locator('.c-btn__label')).toHaveText('Browse careers');
    await expect(button).toHaveAttribute('href', 'https://www.organogenesis.com/');
    await expect(button.locator('.c-icon')).toHaveCount(0);

    // The image is content, so its alt text comes from the media library.
    await expect(careers.locator('.s-careers__media img'))
      .toHaveAttribute('alt', 'A scientist in a white coat and blue gloves looks through a microscope in a laboratory');
  });

  test('stacks heading, body, image and button at 375 with a 347 px image', async ({ page }) => {
    test.skip(page.viewportSize().width >= DESKTOP, 'the stacked layout is the mobile design');

    await page.goto('/');
    const careers = section(page, 'careers');
    const headingBox = await box(careers.locator('.c-section-heading'));
    const bodyBox = await box(careers.locator('.s-careers__body'));
    const imageBox = await box(careers.locator('.s-careers__media img'));
    const buttonBox = await box(careers.locator('.c-btn'));

    // Acceptance criterion: the image is 347 px wide (±2) and square.
    expectWithin(imageBox.width, 347, 2, 'image width');
    expectWithin(imageBox.height, 347, 2, 'image height');

    // Acceptance criterion: the order is heading, text, image, button.
    expect(headingBox.y + headingBox.height, 'the body follows the heading')
      .toBeLessThanOrEqual(bodyBox.y + 0.5);
    expect(bodyBox.y + bodyBox.height, 'the image follows the body')
      .toBeLessThanOrEqual(imageBox.y + 0.5);
    expect(imageBox.y + imageBox.height, 'the button follows the image')
      .toBeLessThanOrEqual(buttonBox.y + 0.5);

    // The button is centred under the image.
    expectWithin(
      buttonBox.x + buttonBox.width / 2,
      imageBox.x + imageBox.width / 2,
      1,
      'button centre'
    );
  });

  test('puts the image on the left when imagePosition is left at 1440', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'imagePosition lays out the desktop design');

    let previous = 'right';
    try {
      previous = await setImagePosition(page, 'left');
      await page.goto('/');

      const careers = section(page, 'careers');
      await expect(careers).toHaveClass(/s-careers--image-left/);

      const content = await box(careers.locator('.s-careers__content'));
      const media = await box(careers.locator('.s-careers__media'));
      const image = await box(careers.locator('.s-careers__media img'));

      expect(media.x, 'the image starts at the container left edge')
        .toBeLessThan(content.x);
      expectWithin(image.width, 535, 2, 'image width');
      expectWithin(image.height, 535, 2, 'image height');
      expectWithin(content.width, 422, 1, 'text column width');
    } finally {
      await setImagePosition(page, previous);
    }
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
    await checkA11y(page, '.s-careers');
  });
});
