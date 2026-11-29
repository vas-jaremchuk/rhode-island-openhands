/* global document, getComputedStyle */
// Scroll-snap carousel — the acceptance criteria of Task 13 at the two design
// widths (`desktop` 1440 and `mobile` 375 in playwright.config.js).
//
// No section widget renders `Carousel` yet (they land in later Tasks), so the
// markup mirrors the component's contract. The player under test is imported
// from source and the stylesheet is the one the page already loaded.
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { checkA11y } from './helpers.mjs';

const PLAYER = new URL('../../modules/asset/ui/src/js/carousel.js', import.meta.url);
const DESKTOP = 1200;
const root = (page) => page.locator('#carousel-fixture');

// Mirrors `Carousel` in `views/components/ui.jsx`. The slide widths are the
// test's own (half the track, so three slides are one and a half tracks);
// section widgets size their real slides.
function fixture({
  count = 3, label = 'Community posts', variant = 'desktop'
} = {}) {
  const slides = Array.from({ length: count }, (_, index) => `
    <div class="c-carousel__slide" role="group" aria-roledescription="slide" aria-label="${index + 1} of ${count}" data-carousel-slide style="flex: 0 0 50%">
      <p>Slide ${index + 1}</p>
    </div>`).join('');
  const thumb = Math.round(1000 / count) / 10;
  return `<div class="c-carousel${variant === 'mobile-only' ? ' c-carousel--mobile-only' : ''}" data-carousel="${variant === 'mobile-only' ? 'mobile-only' : 'desktop'}">
    <div class="c-carousel__track" role="region" aria-roledescription="carousel" aria-label="${label}" tabindex="0" data-carousel-track>${slides}
    </div>
    <div class="c-carousel__controls">
      <div class="c-carousel__progress" aria-hidden="true">
        <span class="c-carousel__progress-thumb" style="inline-size: ${thumb}%" data-carousel-progress></span>
      </div>
      <div class="c-carousel__buttons">
        <button class="c-carousel__button c-carousel__button--prev" type="button" aria-label="Previous slide" data-carousel-prev disabled>
          <svg class="c-icon" aria-hidden="true" focusable="false"><use href="__SPRITE__#chevron-left"></use></svg>
        </button>
        <button class="c-carousel__button c-carousel__button--next" type="button" aria-label="Next slide" data-carousel-next>
          <svg class="c-icon" aria-hidden="true" focusable="false"><use href="__SPRITE__#chevron-right"></use></svg>
        </button>
      </div>
    </div>
  </div>`;
}

// Adds the markup to the rendered page (so the real stylesheet applies) and
// runs the module from source, exposing it for a second call.
async function install(page, markup, { twice = false } = {}) {
  const source = await readFile(PLAYER, 'utf8');
  await page.evaluate(async ({
    source, markup, twice
  }) => {
    const blobUrl = URL.createObjectURL(new Blob([ source ], { type: 'text/javascript' }));
    const module = await import(blobUrl);
    URL.revokeObjectURL(blobUrl);

    const container = document.createElement('div');
    container.className = 'container';
    // The page now also renders the Facility carousel; scope every lookup to
    // this injected fixture so the component test sees only its own markup.
    container.id = 'carousel-fixture';
    // The component builds this URL with `apos.asset.url`; the page knows the
    // asset base for the build under test.
    container.innerHTML = markup.replaceAll(
      '__SPRITE__',
      `${window.apos.assetBaseUrl}/modules/asset/icons.svg`
    );
    document.body.append(container);

    const element = container.querySelector('[data-carousel]');
    module.initCarousel(element);
    if (twice) {
      // Two widget players can both target the same element.
      module.initCarousel(element);
    }
  }, {
    source,
    markup,
    twice
  });
}

function background(locator) {
  return locator.evaluate((el) => getComputedStyle(el).backgroundColor);
}

test.describe('carousel', () => {
  test('starts with previous disabled and reaches the last slide after two clicks', async ({ page }) => {
    await page.goto('/');
    // Instant scrolling, so the assertions see the final position.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await install(page, fixture());

    const track = root(page).locator('[data-carousel-track]');
    const previous = root(page).locator('[data-carousel-prev]');
    const next = root(page).locator('[data-carousel-next]');
    const third = root(page).locator('[data-carousel-slide]').nth(2);

    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();

    await next.click();
    await expect(previous).toBeEnabled();
    await next.click();
    await expect(next).toBeDisabled();

    // "The third slide is in view": its box lies inside the visible track.
    const trackBox = await track.boundingBox();
    const thirdBox = await third.boundingBox();
    expect(thirdBox.x).toBeGreaterThanOrEqual(trackBox.x - 1);
    expect(thirdBox.x + thirdBox.width)
      .toBeLessThanOrEqual(trackBox.x + trackBox.width + 1);
    expect(thirdBox.y).toBeGreaterThanOrEqual(trackBox.y - 1);
    expect(thirdBox.y + thirdBox.height)
      .toBeLessThanOrEqual(trackBox.y + trackBox.height + 1);
  });

  test('sizes the progress thumb from the visible share and moves it with scroll', async ({ page }) => {
    await page.goto('/');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await install(page, fixture());

    const read = () => page.evaluate(() => {
      const track = document.querySelector('#carousel-fixture [data-carousel-track]');
      const progress = document.querySelector('#carousel-fixture .c-carousel__progress');
      const thumb = document.querySelector('#carousel-fixture [data-carousel-progress]');
      const progressBox = progress.getBoundingClientRect();
      const thumbBox = thumb.getBoundingClientRect();
      return {
        trackWidth: track.clientWidth,
        scrollWidth: track.scrollWidth,
        progressWidth: progressBox.width,
        thumbWidth: thumbBox.width,
        thumbLeft: thumbBox.left - progressBox.left
      };
    });

    const progress = root(page).locator('.c-carousel__progress');
    if (page.viewportSize().width >= DESKTOP) {
      // §Components: the progress bar is the mobile control only.
      await expect(progress).toBeHidden();
      return;
    }

    const start = await read();
    // §Components: thumb width = visible ÷ total of the track, inside the
    // 276 px progress track.
    const visibleShare = start.trackWidth / start.scrollWidth;
    expect(start.thumbWidth).toBeCloseTo(start.progressWidth * visibleShare, 0);
    expect(start.thumbLeft).toBeLessThanOrEqual(1);

    await root(page).locator('[data-carousel-next]').click();
    await root(page).locator('[data-carousel-next]').click();

    // The thumb follows on the next animation frame, so poll the final state.
    await expect.poll(async () => Math.round((await read()).thumbLeft))
      .toBeGreaterThan(start.thumbLeft);
    // At the end the thumb's right edge meets the end of the progress track.
    await expect.poll(async () => {
      const end = await read();
      return Math.abs(end.thumbLeft + end.thumbWidth - end.progressWidth);
    }).toBeLessThanOrEqual(1);
  });

  test('registers its listeners once when initialised twice', async ({ page }) => {
    await page.goto('/');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await install(page, fixture(), { twice: true });

    await root(page).locator('[data-carousel-next]').click();

    // One slide per activation: a duplicated listener would jump two. Offsets
    // are measured the way the module measures them, inside the track.
    const state = await page.evaluate(() => {
      const track = document.querySelector('#carousel-fixture [data-carousel-track]');
      const trackLeft = track.getBoundingClientRect().left;
      const offsets = [ ...track.querySelectorAll('[data-carousel-slide]') ]
        .map((slide) => slide.getBoundingClientRect().left - trackLeft);
      // Add the scroll back so the offsets are positions in the content.
      offsets.forEach((offset, index) => {
        offsets[index] = offset + track.scrollLeft;
      });
      return {
        offsets,
        scrollLeft: track.scrollLeft
      };
    });
    expect(Math.abs(state.scrollLeft - state.offsets[1])).toBeLessThanOrEqual(1);
    expect(state.scrollLeft).toBeLessThan(state.offsets[2]);
  });

  test('renders the mobile-only variant as a grid with no controls from `lg`', async ({ page }) => {
    await page.goto('/');
    await install(page, fixture({ variant: 'mobile-only' }));

    const controls = root(page).locator('.c-carousel__controls');
    const track = root(page).locator('[data-carousel-track]');
    const display = () => track.evaluate((el) => getComputedStyle(el).display);

    if (page.viewportSize().width >= DESKTOP) {
      await expect(controls).toBeHidden();
      expect(await display()).toBe('grid');
    } else {
      await expect(controls).toBeVisible();
      expect(await display()).toBe('flex');
    }
  });

  test('measures the §Components sizes at this width', async ({ page }) => {
    await page.goto('/');
    await install(page, fixture());

    const progress = root(page).locator('.c-carousel__progress');
    const thumb = root(page).locator('[data-carousel-progress]');
    const button = root(page).locator('.c-carousel__button').first();

    if (page.viewportSize().width >= DESKTOP) {
      // §Components `carousel-controls` desktop: 60 × 60 --c-surface squares.
      const box = await button.boundingBox();
      expect(Math.round(box.width)).toBe(60);
      expect(Math.round(box.height)).toBe(60);
      expect(await background(button)).toBe('rgb(248, 248, 248)');
      await expect(progress).toBeHidden();
    } else {
      // §Components `carousel-controls` mobile: 276 × 4 --c-track bar with a
      // --c-blue thumb.
      const box = await progress.boundingBox();
      expect(Math.round(box.width)).toBe(276);
      expect(Math.round(box.height)).toBe(4);
      expect(await background(progress)).toBe('rgb(226, 226, 226)');
      expect(await background(thumb)).toBe('rgb(0, 40, 85)');
    }
  });

  test('has no serious or critical axe violations and names every button', async ({ page }) => {
    await page.goto('/');
    await install(page, fixture());

    await checkA11y(page, '#carousel-fixture [data-carousel]');
    await expect(root(page).getByRole('button', { name: 'Previous slide' })).toHaveCount(1);
    await expect(root(page).getByRole('button', { name: 'Next slide' })).toHaveCount(1);
  });

  test('keeps every slide reachable with JavaScript disabled', async ({
    page, browser
  }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const sprite = await page.evaluate(
      () => `${window.apos.assetBaseUrl}/modules/asset/icons.svg`
    );
    // The development build injects the compiled stylesheet from JavaScript, so
    // hand the real rules to the scriptless document.
    const css = await page.evaluate(() => [ ...document.styleSheets ]
      .map((sheet) => {
        try {
          return [ ...sheet.cssRules ].map((rule) => rule.cssText).join('\n');
        } catch {
          return '';
        }
      })
      .join('\n'));

    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: page.viewportSize()
    });
    const scriptless = await context.newPage();
    try {
      await scriptless.setContent(
        `<!doctype html><html lang="en"><head><style>${css}</style></head>` +
        `<body><div class="container" id="carousel-fixture">${fixture().replaceAll('__SPRITE__', sprite)}</div></body></html>`
      );

      const track = scriptless.locator('[data-carousel-track]');
      const third = scriptless.locator('[data-carousel-slide]').nth(2);
      const metrics = await scriptless.evaluate(() => {
        const element = document.querySelector('#carousel-fixture [data-carousel-track]');
        return {
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          overflowX: getComputedStyle(element).overflowX
        };
      });

      expect(metrics.overflowX).toBe('auto');
      expect(metrics.scrollWidth).toBeGreaterThan(metrics.clientWidth);

      const trackBox = await track.boundingBox();
      const before = await third.boundingBox();
      expect(before.x).toBeGreaterThan(trackBox.x + trackBox.width);

      // No player ran: scrolling the track itself is all that is needed.
      await scriptless.evaluate(() => {
        const element = document.querySelector('#carousel-fixture [data-carousel-track]');
        element.scrollLeft = element.scrollWidth;
      });
      const after = await third.boundingBox();
      expect(after.x).toBeGreaterThanOrEqual(trackBox.x - 1);
      expect(after.x + after.width).toBeLessThanOrEqual(trackBox.x + trackBox.width + 1);
    } finally {
      await context.close();
    }
  });
});
