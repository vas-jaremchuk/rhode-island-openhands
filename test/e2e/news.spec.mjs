// News & Events — the acceptance criteria of Task 20 at the two design widths
// (`desktop` 1440 and `mobile` 375 in playwright.config.js). The numbers come
// from reference/spec/02-design-system.md node map row 6, §Components
// `news-card` and §Layout, and reference/screens/news@1440.png / @375.png.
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

test.describe('news', () => {
  test('puts three 422-wide cards in one row at 1440', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'the three-up row is the desktop design');

    await page.goto('/');
    const news = section(page, 'news');
    await expect(news).toHaveCount(1);

    const cards = news.locator('.s-news__card');
    await expect(cards).toHaveCount(3);

    const boxes = [];
    for (let index = 0; index < 3; index += 1) {
      boxes.push(await box(cards.nth(index)));
    }
    for (const [ index, cardBox ] of boxes.entries()) {
      expectWithin(cardBox.width, 422, 2, `card ${index + 1} width`);
      // One row: every card shares the first card's top edge.
      expectWithin(cardBox.y, boxes[0].y, 1, `card ${index + 1} top edge`);
      if (index > 0) {
        expect(cardBox.x).toBeGreaterThan(boxes[index - 1].x + boxes[index - 1].width);
      }
    }

    // §Components `news-card` desktop: padding 42 42 29 on the --c-surface card
    // with the 2 px --c-yellow left border.
    const first = cards.first();
    await expect(first).toHaveCSS('background-color', 'rgb(248, 248, 248)');
    expect(await style(first, 'padding-top')).toBe('42px');
    expect(await style(first, 'padding-right')).toBe('42px');
    expect(await style(first, 'padding-bottom')).toBe('29px');
    expect(await style(first, 'padding-left')).toBe('42px');
    expect(await style(first, 'border-left-width')).toBe('2px');
    expect(await style(first, 'border-left-style')).toBe('solid');
    expect(await style(first, 'border-left-color')).toBe('rgb(255, 205, 3)');

    // The row uses the 1326 px wide container (x = 57 at 1440).
    const container = await box(news.locator('.container'));
    expectWithin(boxes[0].x, container.x, 1, 'first card left edge');
    expectWithin(
      boxes[2].x + boxes[2].width,
      container.x + container.width,
      1,
      'last card right edge'
    );

    // §Typography `title-xl` (62 / 62) and the centred heading.
    const heading = news.locator('.c-section-heading');
    expect(await style(heading, 'text-align')).toBe('center');
    expect(await style(news.locator('.c-section-heading__title'), 'font-size')).toBe('62px');
    await expect(news.locator('.c-section-heading__eyebrow')).toHaveText('The latest');
    await expect(news.locator('.c-section-heading__title')).toHaveText('News & events');

    // The progress bar and the chevrons are the mobile controls.
    await expect(news.locator('.c-carousel__controls')).toBeHidden();
  });

  test('gives the news cards the newspaper icon and the event card the calendar icon', async ({ page }) => {
    await page.goto('/');
    const cards = section(page, 'news').locator('.s-news__card');
    await expect(cards).toHaveCount(3);

    const iconHref = (index) => cards.nth(index).locator('.c-icon use').getAttribute('href');
    expect(await iconHref(0)).toMatch(/#newspaper$/);
    expect(await iconHref(1)).toMatch(/#calendar-days$/);
    expect(await iconHref(2)).toMatch(/#newspaper$/);

    // §Components `news-card`: the icon is 28 px in --c-blue-mid, beside the
    // `MMMM D, YYYY` date.
    const icon = cards.first().locator('.c-icon');
    const iconBox = await box(icon);
    expectWithin(iconBox.width, 28, 1, 'icon width');
    expectWithin(iconBox.height, 28, 1, 'icon height');
    expect(await style(icon, 'color')).toBe('rgb(34, 82, 142)');
    await expect(cards.first().locator('.s-news__date')).toHaveText('December 18, 2025');
    await expect(cards.nth(1).locator('.s-news__date')).toHaveText('November 10, 2025');
    await expect(cards.nth(2).locator('.s-news__date')).toHaveText('April 8, 2025');

    // The card title is `card-title` and the excerpt is clamped to three lines.
    expect(await style(cards.first().locator('.s-news__title'), 'font-size')).toBe('22px');
    expect(await style(cards.first().locator('.s-news__excerpt'), '-webkit-line-clamp')).toBe('3');
  });

  test('sends READ MORE to the item link and the button to the Organogenesis site', async ({ page }) => {
    await page.goto('/');
    const news = section(page, 'news');

    const links = news.locator('.s-news__card .c-link-more');
    await expect(links).toHaveCount(3);
    for (let index = 0; index < 3; index += 1) {
      await expect(links.nth(index)).toHaveAttribute('href', 'https://www.organogenesis.com/');
      await expect(links.nth(index)).toHaveText(/read more/i);
    }

    const button = news.locator('.c-btn');
    await expect(button).toHaveAttribute('href', 'https://www.organogenesis.com/');
    await expect(button.locator('.c-btn__label')).toHaveText('View all news & events');
  });

  test('renders 333-wide cards in a working carousel at 375', async ({ page }) => {
    test.skip(page.viewportSize().width >= DESKTOP, 'the carousel is the mobile design');

    await page.goto('/');
    const news = section(page, 'news');
    const cards = news.locator('.s-news__card');
    await expect(cards).toHaveCount(3);

    // §Components `news-card` mobile: w 333, padding 29 30.
    const cardBox = await box(cards.first());
    expectWithin(cardBox.width, 333, 2, 'card width');
    expect(await style(cards.first(), 'padding-top')).toBe('29px');
    expect(await style(cards.first(), 'padding-right')).toBe('30px');
    expect(await style(cards.first(), 'padding-left')).toBe('30px');

    // Below `lg` the cards are the shared carousel: progress bar and chevrons
    // under the cards (§Components `carousel-controls`).
    await expect(news.locator('.c-carousel')).toHaveAttribute('data-carousel', 'mobile-only');
    const progress = news.locator('.c-carousel__progress');
    await expect(progress).toBeVisible();
    const progressBox = await box(progress);
    expectWithin(progressBox.width, 276, 1, 'progress width');
    expectWithin(progressBox.height, 4, 1, 'progress height');
    expect(progressBox.y).toBeGreaterThan(cardBox.y + cardBox.height);

    const buttons = news.locator('.c-carousel__button');
    await expect(buttons).toHaveCount(2);
    expect(Math.round((await box(buttons.nth(0))).width)).toBe(23);
    expect(Math.round((await box(buttons.nth(0))).height)).toBe(48);
    expect(Math.round((await box(buttons.nth(1))).width)).toBe(24);

    // One next click moves the second card to the track's left edge.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const track = news.locator('[data-carousel-track]');
    const next = news.locator('[data-carousel-next]');
    await expect(next).toBeEnabled();
    await next.click();

    const trackBox = await box(track);
    const secondBox = await box(cards.nth(1));
    expectWithin(secondBox.x, trackBox.x, 1, 'the second card starts at the track edge');
    expect(secondBox.x + secondBox.width)
      .toBeLessThanOrEqual(trackBox.x + trackBox.width + 1);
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
    await checkA11y(page, '.s-news');
  });
});
