// Tablet widths 768 – 1199 — the acceptance criteria of Task 25 and
// reference/spec/02-design-system.md §Layout: `md` keeps the mobile
// structure with a wider container and 2-up cards where the desktop shows 3.
// The page must not scroll horizontally at any width from 360 to 1600.
/* global document, getComputedStyle */
import { expect, test } from '@playwright/test';
import { section } from './helpers.mjs';

const TABLET_WIDTHS = [ 768, 1024, 1199 ];
// §Layout breakpoints: `md` ends at 1199 and `lg` starts at 1200.
const LG = 1200;

async function box(locator) {
  const rect = await locator.boundingBox();
  expect(rect, 'the element is laid out').not.toBeNull();
  return rect;
}

async function openAt(page, width) {
  await page.setViewportSize({
    width,
    height: 900
  });
  await page.goto('/');
}

// Groups boxes into visual rows by their top edge.
function rows(boxes, tolerance = 1) {
  const grouped = [];
  for (const item of boxes) {
    const row = grouped.find((candidate) => Math.abs(candidate[0].y - item.y) <= tolerance);
    if (row) {
      row.push(item);
    } else {
      grouped.push([ item ]);
    }
  }
  return grouped;
}

test.describe('tablet widths', () => {
  test('keeps the page inside the viewport from 360 to 1600', async ({ page }) => {
    for (const width of [ 360, 375, ...TABLET_WIDTHS, LG, 1440, 1600 ]) {
      await openAt(page, width);
      const sizes = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth
      }));
      expect(sizes.scrollWidth, `no horizontal page scroll at ${width}px`)
        .toBe(sizes.innerWidth);
    }
  });

  test('puts the news cards 2-up at 1024 and 3-up at 1200', async ({ page }) => {
    for (const width of TABLET_WIDTHS) {
      await openAt(page, width);
      const cards = section(page, 'news').locator('.s-news__card');
      await expect(cards).toHaveCount(3);

      const boxes = [];
      for (let index = 0; index < 3; index += 1) {
        boxes.push(await box(cards.nth(index)));
      }
      // Two cards share the first row and the third starts the second row.
      expect(boxes[1].y, `cards 1 and 2 share a row at ${width}px`).toBeCloseTo(boxes[0].y, 0);
      expect(boxes[1].x, `card 2 follows card 1 at ${width}px`).toBeGreaterThan(boxes[0].x);
      expect(boxes[2].y, `card 3 wraps at ${width}px`).toBeGreaterThan(boxes[0].y);
      expect(boxes[2].x, `card 3 returns to the first column at ${width}px`)
        .toBeCloseTo(boxes[0].x, 0);

      // The grid shows every card, so the carousel controls are gone.
      await expect(section(page, 'news').locator('.c-carousel__controls')).toBeHidden();
    }

    await openAt(page, LG);
    const desktopCards = section(page, 'news').locator('.s-news__card');
    const desktopBoxes = [];
    for (let index = 0; index < 3; index += 1) {
      desktopBoxes.push(await box(desktopCards.nth(index)));
    }
    for (const desktopBox of desktopBoxes) {
      expect(desktopBox.y, 'the desktop row holds all three cards').toBeCloseTo(desktopBoxes[0].y, 0);
    }
  });

  test('puts the impact statistics 2-up at 1024', async ({ page }) => {
    for (const width of TABLET_WIDTHS) {
      await openAt(page, width);
      const stat = section(page, 'impact').locator('.s-impact__stat');
      await expect(stat).toHaveCount(4);

      const boxes = [];
      for (let index = 0; index < 4; index += 1) {
        boxes.push(await box(stat.nth(index)));
      }

      const layout = rows(boxes);
      expect(layout.map((row) => row.length), `two statistics per row at ${width}px`)
        .toEqual([ 2, 2 ]);
      expect(layout[1][0].y).toBeGreaterThan(layout[0][0].y);
      expect(layout[1][0].x).toBeCloseTo(layout[0][0].x, 0);

      // §Components `stat` mobile: the 309 px column keeps its 282 px rule.
      for (let index = 0; index < 4; index += 1) {
        expect(Math.round(boxes[index].width), `stat ${index + 1} width`).toBe(309);
        const rule = await stat.nth(index).evaluate((el) => getComputedStyle(el, '::after').width);
        expect(rule, `stat ${index + 1} rule`).toBe('282px');
      }
    }
  });

  test('does not let the cards, statistics or collage cover their text', async ({ page }) => {
    await openAt(page, 1024);

    const news = section(page, 'news');
    const cards = news.locator('.s-news__card');
    for (let index = 0; index < 3; index += 1) {
      const card = cards.nth(index);
      const cardBox = await box(card);
      for (const selector of [ '.s-news__title', '.s-news__excerpt', '.s-news__more' ]) {
        const part = card.locator(selector);
        if (await part.count() === 0) {
          continue;
        }
        const partBox = await box(part);
        expect(partBox.x, `${selector} starts inside card ${index + 1}`)
          .toBeGreaterThanOrEqual(cardBox.x);
        expect(partBox.x + partBox.width, `${selector} ends inside card ${index + 1}`)
          .toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
        expect(partBox.y + partBox.height, `${selector} ends inside card ${index + 1}`)
          .toBeLessThanOrEqual(cardBox.y + cardBox.height + 1);
      }
    }

    const impact = section(page, 'impact');
    const stats = impact.locator('.s-impact__stat');
    for (let index = 0; index < 4; index += 1) {
      const valueBox = await box(stats.nth(index).locator('.s-impact__stat-value'));
      const labelBox = await box(stats.nth(index).locator('.s-impact__stat-label'));
      // The value is above the 2 px rule, which is above the label.
      expect(valueBox.y + valueBox.height, `value ${index + 1} stays above its label`)
        .toBeLessThanOrEqual(labelBox.y);
    }

    // The collage sits below the section's copy, never over it.
    const lead = await box(section(page, 'facility').locator('.s-facility__lead'));
    const collage = await box(section(page, 'facility').locator('.s-facility__collage'));
    expect(collage.y, 'the collage starts below the lead').toBeGreaterThan(lead.y + lead.height);
  });
});
