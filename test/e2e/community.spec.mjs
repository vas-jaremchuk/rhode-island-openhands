// From our community — the acceptance criteria of Task 18 at the two design
// widths (`desktop` 1440 and `mobile` 375 in playwright.config.js). The numbers
// come from reference/spec/02-design-system.md node map row 4, §Components
// `post-card` and `carousel-controls`, and reference/screens/community@1440.png
// / @375.png.
/* global document, getComputedStyle */
import { expect, test } from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const DESKTOP = 1200;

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

test.describe('community', () => {
  test('puts the left heading and the two controls in the container at 1440', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'the top-right controls are the desktop design');

    await page.goto('/');
    const community = section(page, 'community');
    await expect(community).toHaveCount(1);

    const container = await box(community.locator('.container'));
    const heading = community.locator('.c-section-heading');
    const headingBox = await box(heading);

    // The heading starts at the container's left edge and reads left.
    expectWithin(headingBox.x, container.x, 1, 'heading left edge');
    expect(await style(heading, 'text-align')).toBe('left');
    expect(await style(heading, 'align-items')).toBe('flex-start');

    const buttons = community.locator('.c-carousel__button');
    await expect(buttons).toHaveCount(2);
    const previous = await box(buttons.nth(0));
    const next = await box(buttons.nth(1));

    // §Components `carousel-controls` desktop: 60 × 60 --c-surface squares.
    expect(Math.round(previous.width)).toBe(60);
    expect(Math.round(previous.height)).toBe(60);
    expect(Math.round(next.width)).toBe(60);
    expect(Math.round(next.height)).toBe(60);
    await expect(buttons.nth(0)).toHaveCSS('background-color', 'rgb(248, 248, 248)');

    // The controls sit at the container's right edge, above the cards.
    expectWithin(next.x + next.width, container.x + container.width, 2, 'controls right edge');
    const card = await box(community.locator('.s-community__card').first());
    expect(next.y + next.height).toBeLessThan(card.y);

    // §Components: the progress bar is the mobile control only.
    await expect(community.locator('.c-carousel__progress')).toBeHidden();
  });

  test('renders the first post card at 1101 × 494 with a 494² image', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'the row card is the desktop design');

    await page.goto('/');
    const community = section(page, 'community');
    const card = community.locator('.s-community__card').first();
    const cardBox = await box(card);

    expectWithin(cardBox.width, 1101, 2, 'card width');
    expectWithin(cardBox.height, 494, 2, 'card height');
    await expect(card).toHaveCSS('background-color', 'rgb(248, 248, 248)');

    const mediaBox = await box(community.locator('.s-community__media').first());
    expectWithin(mediaBox.width, 494, 1, 'image width');
    expectWithin(mediaBox.height, 494, 1, 'image height');

    const contentBox = await box(community.locator('.s-community__content').first());
    expect(mediaBox.x + mediaBox.width).toBeLessThanOrEqual(contentBox.x + 1);

    // §Components `post-card`: the photo multiplies into the surface colour.
    expect(await style(community.locator('.s-community__media .c-picture').first(), 'mix-blend-mode'))
      .toBe('multiply');

    const avatar = community.locator('.s-community__avatar').first();
    const avatarBox = await box(avatar);
    expect(Math.round(avatarBox.width)).toBe(60);
    expect(await style(avatar, 'border-radius')).toBe('50%');

    // §Typography `post-author` 24/32, `meta-post` 18/32, `post-title` 32/38,
    // `body-l` 22/32.
    const author = community.locator('.s-community__author').first();
    expect(await style(author, 'font-size')).toBe('24px');
    expect(await style(author, 'font-weight')).toBe('700');
    expect(await style(author, 'font-family')).toContain('Roboto');
    expect(await style(community.locator('.s-community__meta').first(), 'font-size')).toBe('18px');
    expect(await style(community.locator('.s-community__title').first(), 'font-size')).toBe('32px');
    expect(await style(community.locator('.s-community__excerpt').first(), 'font-size')).toBe('22px');

    // The card shows the title and the excerpt; READ MORE is the uppercase link.
    await expect(community.locator('.s-community__excerpt').first()).toBeVisible();
    const more = community.locator('.c-link-more').first();
    expect(await style(more, 'text-transform')).toBe('uppercase');
    await expect(more).toHaveText(/read more/i);
  });

  test('moves the second post into view after one next click', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const community = section(page, 'community');
    const track = community.locator('[data-carousel-track]');
    const second = community.locator('.s-community__card').nth(1);
    const next = community.locator('[data-carousel-next]');

    await expect(next).toBeEnabled();
    await next.click();

    const trackBox = await box(track);
    const secondBox = await box(second);
    expectWithin(secondBox.x, trackBox.x, 1, 'the second card starts at the track edge');
    expect(secondBox.x + secondBox.width)
      .toBeLessThanOrEqual(trackBox.x + trackBox.width + 1);
  });

  test('renders 333-wide cards with the image on top at 375', async ({ page }) => {
    test.skip(page.viewportSize().width >= DESKTOP, 'the stacked card is the mobile design');

    await page.goto('/');
    const community = section(page, 'community');
    const card = community.locator('.s-community__card').first();
    const cardBox = await box(card);

    expectWithin(cardBox.width, 333, 2, 'card width');
    expectWithin(cardBox.height, 580, 2, 'card height');

    const mediaBox = await box(community.locator('.s-community__media').first());
    expectWithin(mediaBox.width, 333, 1, 'image width');
    expectWithin(mediaBox.height, 333, 1, 'image height');

    const contentBox = await box(community.locator('.s-community__content').first());
    expect(mediaBox.y + mediaBox.height).toBeLessThanOrEqual(contentBox.y + 1);

    // The mobile card shows the title only; the excerpt is a desktop element.
    await expect(community.locator('.s-community__excerpt').first()).toBeHidden();
    await expect(community.locator('.c-link-more').first()).toBeVisible();

    const avatarBox = await box(community.locator('.s-community__avatar').first());
    expect(Math.round(avatarBox.width)).toBe(48);
    // §Typography mobile: `post-author` 20/20, `meta-post` 18/18,
    // `post-title` rendered as `body` 18/28.
    expect(await style(community.locator('.s-community__author').first(), 'font-size')).toBe('20px');
    expect(await style(community.locator('.s-community__meta').first(), 'font-size')).toBe('18px');
    expect(await style(community.locator('.s-community__title').first(), 'font-size')).toBe('18px');
  });

  test('puts the progress bar and the chevrons below the cards at 375', async ({ page }) => {
    test.skip(page.viewportSize().width >= DESKTOP, 'the under-card controls are the mobile design');

    await page.goto('/');
    const community = section(page, 'community');
    const cardBox = await box(community.locator('.s-community__card').first());
    const layoutBox = await box(community.locator('.s-community__layout'));

    const progress = community.locator('.c-carousel__progress');
    const thumb = community.locator('[data-carousel-progress]');
    const progressBox = await box(progress);

    // §Components `carousel-controls` mobile: 276 × 4 --c-track bar with a
    // --c-blue thumb, starting at the container's left edge.
    expectWithin(progressBox.width, 276, 1, 'progress width');
    expectWithin(progressBox.height, 4, 1, 'progress height');
    expectWithin(progressBox.x, layoutBox.x, 1, 'progress left edge');
    expect(progressBox.y).toBeGreaterThan(cardBox.y + cardBox.height);
    await expect(progress).toHaveCSS('background-color', 'rgb(226, 226, 226)');
    await expect(thumb).toHaveCSS('background-color', 'rgb(0, 40, 85)');

    const buttons = community.locator('.c-carousel__button');
    await expect(buttons).toHaveCount(2);
    const previous = await box(buttons.nth(0));
    const next = await box(buttons.nth(1));
    expect(Math.round(previous.width)).toBe(23);
    expect(Math.round(previous.height)).toBe(48);
    expect(Math.round(next.width)).toBe(24);
    expect(next.y).toBeGreaterThan(cardBox.y + cardBox.height);
    expectWithin(next.x + next.width, layoutBox.x + layoutBox.width, 1, 'chevrons right edge');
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
    await checkA11y(page, '.s-community');
  });
});
