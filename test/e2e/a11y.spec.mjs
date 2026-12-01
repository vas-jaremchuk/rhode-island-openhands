/* global document, getComputedStyle */
// Accessibility audit of the assembled home page — Task 26 and
// reference/spec/04-frontend.md §Accessibility (WCAG 2.2 AA):
//
//   - axe on the full page at the two design widths and at 1024 px
//   - the tab order follows the Figma sections and every focused control shows
//     the 3 px ring, with a colour that contrasts with the background it sits on
//   - every control keeps a hit area of at least 44 × 44
//
// `test/a11y-report.md` records these checks and the manual ones beside them.
import { expect, test } from '@playwright/test';
import { checkA11y } from './helpers.mjs';

// The two design widths plus the widest tablet (`reference/spec/02-design-system.md`
// §Layout: `md` 768, `lg` 1200). 1024 is the width the issue names.
const AXE_WIDTHS = [ 375, 1024, 1440 ];

// Figma node map rows 2–9: the sections that hold a control, in page order. The
// hero has none.
const SECTION_ORDER = [
  's-facility',
  's-impact',
  's-community',
  's-education',
  's-news',
  's-careers',
  's-about',
  's-contact'
];

// §Accessibility: blue (`--c-blue`) on the light sections, yellow (`--c-yellow`)
// on the navy About section and the dark header.
const BLUE = 'rgb(0, 40, 85)';
const YELLOW = 'rgb(255, 205, 3)';

// Site chrome above the sections; not part of the Figma section order.
const HEADER = 'header';

// The 44 × 44 minimum; a hit area is measured from the box and from an
// absolutely positioned `::before`/`::after` that extends it. Half a pixel of
// slack absorbs sub-pixel layout.
const MIN_TARGET = 43.5;

function focusedStep(header) {
  const element = document.activeElement;
  if (!element || element === document.body) {
    return null;
  }
  const section = element.closest('section');
  const name = section
    ? [ ...section.classList ].find((className) => /^s-[a-z]+$/.test(className))
    : (element.closest('header') ? header : 'other');
  // The form fields draw their ring on the bordered box rather than on the
  // native control (`.c-form-field:focus-within`), so the box is the ring the
  // visitor sees.
  const ringed = element.closest('.c-form-field') || element;
  const style = getComputedStyle(ringed);
  return {
    tag: element.tagName.toLowerCase(),
    className: String(element.className.baseVal ?? element.className).trim(),
    name,
    ring: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`
  };
}

test.describe('accessibility', () => {
  // Acceptance criterion: zero serious or critical axe violations at 375, 1024
  // and 1440. `checkA11y` runs axe over the whole document.
  test('has no serious or critical axe violations at 375, 1024 and 1440', async ({ page }) => {
    for (const width of AXE_WIDTHS) {
      await page.setViewportSize({
        width,
        height: 900
      });
      await page.goto('/');
      await checkA11y(page);
    }
  });

  // Acceptance criterion: tabbing visits the sections in Figma order and every
  // focused control shows a 3 px outline. The loop stops when Tab leaves the
  // document, which also proves no control traps focus.
  test('tabs through the sections in order with a 3 px focus ring', async ({ page }) => {
    await page.goto('/');
    const steps = [];
    for (let index = 0; index < 80; index++) {
      await page.keyboard.press('Tab');
      const step = await page.evaluate(focusedStep, HEADER);
      if (!step) {
        break;
      }
      steps.push(step);
    }

    // Every focused control — buttons, links, the carousel track and its
    // chevrons, the video posters and the form fields — carries the ring.
    const withoutRing = steps
      .filter(({ ring }) => ring !== `3px solid ${BLUE}` && ring !== `3px solid ${YELLOW}`)
      .map(({
        tag, className, ring
      }) => `${tag}.${className}: ${ring}`);
    expect(withoutRing, 'every focused element shows a 3 px solid outline').toEqual([]);

    // The sections are entered in the order they appear on the page; the header
    // links (desktop only, Q-5) come before them.
    const visited = steps
      .map(({ name }) => name)
      .filter((name) => name !== HEADER && name !== 'other')
      .filter((name, index, names) => index === 0 || names[index - 1] !== name);
    expect(visited, 'the tab order follows the Figma sections').toEqual(SECTION_ORDER);
  });

  // §Accessibility: the ring colour depends on the background it is drawn on —
  // yellow on the navy About section and the header, blue on the light ones.
  test('colours the focus ring against the section background', async ({ page }) => {
    await page.goto('/');
    const width = page.viewportSize().width;
    const rings = [
      // Light sections: --c-blue on white / --c-surface.
      [ 'section.s-facility .c-btn', BLUE ],
      [ 'section.s-news .c-btn', BLUE ],
      [ 'section.s-community .c-carousel__button--next', BLUE ],
      [ 'section.s-contact .c-btn', BLUE ],
      // Dark sections: --c-yellow on --g-navy.
      [ 'section.s-about .c-btn', YELLOW ]
    ];
    if (width >= 1200) {
      rings.push(
        [ '.c-header__link', YELLOW ],
        [ '.c-btn--outline-white', YELLOW ]
      );
    }
    for (const [ selector, colour ] of rings) {
      const control = page.locator(selector).first();
      await control.scrollIntoViewIfNeeded();
      // `focusVisible` mirrors what a keyboard visitor gets, without the
      // browser's own focus heuristics deciding for the test.
      await control.evaluate((element) => element.focus({ focusVisible: true }));
      await expect(control, `${selector} ring`).toHaveCSS('outline-color', colour);
      await expect(control, `${selector} ring width`).toHaveCSS('outline-width', '3px');
    }
  });

  // §Accessibility: all interactive elements are at least 44 × 44; the design's
  // smaller glyphs (23 × 48 carousel chevrons, 32 px header button, 18 px READ
  // MORE line) extend their hit area with a pseudo-element that keeps the
  // drawn size.
  test('gives every control a 44 × 44 hit area', async ({ page }) => {
    await page.goto('/');
    const { undersized, measured } = await page.evaluate((minimum) => {
      const selector = 'a[href], button, select, input:not([type="hidden"]), textarea';
      const undersized = [];
      let measured = 0;
      for (const element of document.querySelectorAll(selector)) {
        // The contact form's honeypot is not a control the visitor can reach.
        if (element.tabIndex < 0 || element.closest('.u-visually-hidden')) {
          continue;
        }
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        if (!rect.width || !rect.height || style.display === 'none' || style.visibility === 'hidden') {
          continue;
        }
        let width = rect.width;
        let height = rect.height;
        for (const pseudo of [ '::before', '::after' ]) {
          const generated = getComputedStyle(element, pseudo);
          if (generated.content === 'none' || generated.position !== 'absolute') {
            continue;
          }
          width = Math.max(width, parseFloat(generated.width) || 0);
          height = Math.max(height, parseFloat(generated.height) || 0);
        }
        measured += 1;
        if (width < minimum || height < minimum) {
          const className = String(element.className.baseVal ?? element.className).trim();
          undersized.push(`${element.tagName.toLowerCase()}.${className}: ${Math.round(width)}×${Math.round(height)}`);
        }
      }
      return {
        undersized,
        measured
      };
    }, MIN_TARGET);
    // Guard against a selector that matches nothing: the page has dozens of
    // controls.
    expect(measured, 'the page renders controls').toBeGreaterThanOrEqual(20);
    expect(undersized, 'every control is at least 44 × 44').toEqual([]);
  });
});
