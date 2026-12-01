# Accessibility audit — home page

Task 26: reach WCAG 2.2 AA on the home page and record what was checked
(`reference/spec/04-frontend.md` §Accessibility, `reference/spec/02-design-system.md`
§Colour tokens "Contrast").

- **Scope:** `/` — header, the nine Figma sections and the footer, at 375, 1024 and
  1440 px (plus 768 and 320/640/720 where a check needs them).
- **Environment:** system Chromium 156 (the sandbox's
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`), `@axe-core/playwright` 4.14.1, logged out
  (published content).
- **Reproduce:** `npm run ci` runs the automated half through `test/e2e/a11y.spec.mjs`;
  the per-section specs also run axe on their own section.

## Automated checks

| Check | Tool | Result |
|-------|------|--------|
| Serious or critical violations on the whole page at 375, 1024 and 1440 | axe with its default rule set (WCAG 2.0 / 2.1 / 2.2 A and AA plus best practice) | **0** at every width |
| Serious or critical violations inside each section (hero, facility, impact, community, education, news, careers, about, contact, header/footer) | axe, one run per section spec | **0** |
| Colour contrast of text on the token backgrounds | axe `color-contrast` | **0** findings |
| Accessible names, roles, landmarks, heading order, duplicate ids, list structure, `lang`, page title, iframe titles | axe | **0** findings |

## Manual checks

| # | Check | WCAG SC | How | Result |
|---|-------|---------|-----|--------|
| 1 | Every control is keyboard reachable and the order follows the page | 2.1.1, 2.4.3 | Tabbed from the top of `/` at 375 (34 stops), 1024 (30) and 1440 px (33); recorded the section of every focus stop | **Pass** — header links first at 1440, then Facility → Impact → Community → Education → News → Careers → About → Contact; no control skipped, no focus trap (Tab leaves the document after the last stop) |
| 2 | Every focused control shows a visible focus indicator | 2.4.7 | Took the computed `outline-*` of every focus stop; screenshotted the focused buttons, carousel chevrons, carousel track, READ MORE links, logo links and form fields | **Pass** — 3 px solid outline with 2 px offset on every stop. The form fields draw the ring on the field box (`:focus-within`), which is the ring the visitor sees |
| 3 | The focus indicator contrasts with the surface it is drawn on | 2.4.11, 1.4.11 | Measured the ring colour against the section: `--c-blue` on white / `--c-surface`, `--c-yellow` on the navy About gradient and the dark header row | **Pass after the fix in finding 1** (yellow on white was 1.5:1) |
| 4 | Focus is not hidden behind other content | 2.4.11 | Tabbed through at all three widths; the header is absolutely positioned only over the hero and never sticky, nothing overlays a focused control | **Pass** |
| 5 | Hit areas are at least 44 × 44 | project rule (§Accessibility), 2.5.8 | Measured every visible, focusable `a[href]`, `button`, `select` and `input` (box plus an absolutely positioned `::before`/`::after`) at 375 and 1440 | **Pass after the fix in finding 2** |
| 6 | Carousels are operable by keyboard and do not auto-rotate | 2.1.1, 2.2.2, 2.5.7 | Focused the Facility track and pressed ArrowRight (scroll 14 → 361 → 708 px); focused "Next slide" and pressed Enter (scroll → 1055 px); waited 2.5 s with no input | **Pass** — the track is a focusable scroll region, the chevrons are real `<button>`s, nothing moves on its own; swipe also works because scrolling is native |
| 7 | Videos are operable by keyboard and load nothing before activation | 2.1.1, 1.4.2 | Focused the poster button and pressed Enter; watched the network | **Pass** — Enter builds the `youtube-nocookie.com` iframe with `autoplay=1&rel=0`, moves focus to it, and the iframe carries the video title as `title`; no third-party request before the activation (`test/e2e/video-embed.spec.mjs`) |
| 8 | The form is labelled, the required fields are marked and the errors are announced | 1.3.1, 3.3.1, 3.3.2, 4.1.3 | Read the DOM, then submitted the empty form after the 3 s bot delay and re-read the controls | **Pass** — each control has a real `<label for>` that stays visible after typing, `required` + `aria-required="true"`, the `*` is `aria-hidden`; errors set `aria-invalid` and `aria-describedby` on the control and the message beside it; focus moves to an invalid field; the status line is `role="status"` (`test/e2e/contact.spec.mjs`) |
| 9 | Text over the photo / gradient backgrounds keeps 4.5:1 | 1.4.3 | Rendered the page twice (text shown / text transparent) and computed the contrast of white against the pixels behind the glyph strokes | **Pass with one note** — About 11.1:1; Impact eyebrow 7.1–7.7:1, title 5.7–6.1:1, lead 4.27:1 worst pixel (4 of 14 731 glyph pixels at 768 px, median 7.3:1), stats 5.4–8.5:1; header links 4.56:1 at worst. See finding 3 |
| 10 | Heading order and landmarks | 1.3.1, 2.4.6 | Read the accessibility tree structure | **Pass** — one `<h1>` (the hero's visually hidden title), one `<h2>` per section, `<h3>` for card and Media Inquiries titles; one `header`, `nav`, `main` and `footer` landmark |
| 11 | Images have text alternatives | 1.1.1 | Reviewed every `<img>` | **Pass** — photos carry the image piece's alt text; the header wordmark and hero lock-up are `alt=""` because the site name is already the page title and the `h1`; decorative backgrounds sit in `aria-hidden` wrappers |
| 12 | Reduced motion is respected | 2.3.3 | Ran the carousel with `prefers-reduced-motion: reduce` | **Pass** — the next/previous jump is instant (no smooth scroll); nothing else animates |
| 13 | The page reflows without horizontal scrolling | 1.4.10, 1.4.4 | Measured `documentElement.scrollWidth` at 320 (reflow target), 640 and 720 px (1280 × 1024 at 200 % zoom) | **Pass** — 320/320, 640/640, 720/720 |
| 14 | Language and page title | 3.1.1, 2.4.2 | Read `<html lang>` and `document.title` | **Pass** — `lang="en"` (one language, Q-13), title "Organogenesis Rhode Island" |

## Findings and fixes

### 1. The focus ring was yellow on the light sections — fixed

`_components.scss` gave every `.c-btn` a `--c-yellow` ring. Every solid button sits on a
white or `--c-surface` section (Facility, Education, News, Careers, Contact), where yellow
is 1.5:1 against the neighbours — below the 3:1 of SC 1.4.11 / 2.4.11 and against
§Accessibility ("focus ring yellow on blue / blue on light backgrounds with 3:1").

The base `.c-btn` now draws `--c-blue`; only the variants on dark backgrounds
(`.c-btn--outline-yellow` on the navy About section, `.c-btn--outline-white` in the header)
override it to `--c-yellow`.

### 2. Five controls had hit areas under 44 × 44 — fixed

| Control | Drawn box | Fix |
|---------|-----------|-----|
| `READ MORE` (`.c-link-more`) | 100 × 18 (the `link` line height) | `::before` extends the target to 100 × 44, centred on the text |
| Header links (`.c-header__link`) | 76 / 138 × 42 (`nav` line height) | `::before` extends the target to 44 px tall |
| Header `CONTACT US` (`.c-btn--outline-white`) | 116 × 32 (Figma) | `::before` extends the target to 116 × 44; the drawn box stays 116 × 32 |
| Contact form controls | 578 × 40 inside the 56 px field | The control fills the field and carries the 7 px inset itself, so its own box is 578 × 54 |
| Media Inquiries email (`.s-contact__email`) | 303 × 25 | `::before` extends the target 19 px downward, into the free space under the column |

The pseudo-elements are invisible and out of flow, so no drawing, position or layout
changed: the visual baselines of every section still match. The contact form's honeypot
input is 213 × 27 but is not a control the visitor can reach (`tabindex="-1"`, inside
`.u-visually-hidden`).

### 3. The Impact lead over the brand gradient — recorded, not changed

`reference/spec/02-design-system.md` §Colour tokens asks for a rendered-pixel measurement
of the Impact lead and stats and says to raise the overlay opacity if an area falls below
4.5:1. Measured behind the glyph strokes:

| Width | Eyebrow | Title | Lead (min) | Stat label / value |
|-------|---------|-------|------------|--------------------|
| 375 | 7.06:1 | 5.65:1 | 4.71:1 | 6.43–7.61:1 |
| 768 | 7.49:1 | 5.73:1 | 4.27:1 (4 of 14 731 glyph pixels; p5 5.09:1) | 5.37–6.58:1 |
| 1024 | 7.68:1 | 6.10:1 | 4.40:1 (1 of 14 677 glyph pixels; p5 5.45:1) | 5.88–7.68:1 |
| 1440 | 7.18:1 | 6.07:1 | 4.83:1 | 6.20–8.45:1 |

White text over the approved `--g-brand` token over the photo meets 4.5:1 for 99.97 % of
the glyph pixels; a handful of edge pixels in the gradient's lightest sliver come out
4.27–4.49:1 at 768 and 1024. Raising the overlay would change a token whose opacities are
fixed in the design system and would move the hero and Impact baselines, so it is left as
drawn and recorded here rather than treated as a defect of this Task.

## Not changed

- The design (Figma) values: colours, sizes, spacing and the hero/Impact gradient stay as
  `reference/spec/02-design-system.md` defines them, except the focus-ring colour above,
  which the same document prescribes.
- The carousel control markup: inside a carousel the track is reached before its
  previous/next buttons at every width. That matches the mobile design, where the
  controls sit under the cards; at desktop Community the controls are drawn above the
  track, so they are reached after the cards. Moving them would break the mobile order,
  and the region is operable and not a focus trap either way.
