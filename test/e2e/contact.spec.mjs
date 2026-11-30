/* global document, getComputedStyle */
// Contact — the acceptance criteria of Task 23 at the two design widths
// (`desktop` 1440 and `mobile` 375 in `playwright.config.js`). The numbers come
// from reference/spec/02-design-system.md node map row 9, §Components
// `form-field` / `media-contact`, reference/spec/04-frontend.md §Section
// layouts (Contact) and reference/screens/contact@1440.png / @375.png.
//
// The submit tests talk to the real `contact-form` service
// (reference/spec/03-backend.md §7), which allows five submissions per IP per
// ten minutes. The three submit cases below make five requests across the two
// projects (success and invalid email at both widths, the no-JavaScript
// redirect once), so a new case has to budget for that limit.
import { expect, test } from '@playwright/test';
import { checkA11y, section } from './helpers.mjs';

const DESKTOP = 1200;
const MEDIA = {
  name: 'Cheston Turbyfill',
  role: 'VP of Corporate Communications, Organogenesis',
  email: 'communications@organo.com'
};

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

// The service drops a submission made less than three seconds after the page
// rendered (reference/spec/03-backend.md §7 step 1), so every test waits past
// the trap before submitting, as a human visitor would.
const HUMAN_DELAY = 3200;

async function fillValidForm(page, email) {
  await page.selectOption('select[name=areaOfInterest]', 'option-b');
  await page.fill('input[name=fullName]', 'Ada Lovelace');
  await page.fill('input[name=email]', email);
}

// Logs in through the API (the CSRF cookie comes from the page load) and
// returns the stored submissions for `email`. The piece's REST query does not
// filter on `email`, so the run's few rows are filtered here.
async function storedSubmissions(page, email) {
  const login = await page.request.post('/api/v1/@apostrophecms/login/login', {
    data: {
      username: 'admin',
      password: 'admin',
      session: true
    }
  });
  expect(login.ok(), 'the admin logs in').toBeTruthy();
  const response = await page.request.get('/api/v1/contact-submission?perPage=100');
  expect(response.ok(), 'submissions are readable through the API').toBeTruthy();
  const body = await response.json();
  return body.results.filter((submission) => submission.email === email);
}

test.describe('contact', () => {
  test('renders the form column, the yellow divider and Media Inquiries at 1440', async ({ page }) => {
    test.skip(page.viewportSize().width < DESKTOP, 'the two-column layout is the desktop design');

    await page.goto('/');
    const contact = section(page, 'contact');
    await expect(contact).toHaveCount(1);

    // Node map row 9: 560 px tall on the --g-contact gradient.
    const contactBox = await box(contact);
    expectWithin(contactBox.height, 560, 2, 'section height');
    expect(await style(contact, 'background-image'))
      .toBe('linear-gradient(rgb(239, 242, 244), rgb(255, 255, 255))');

    // §Components `form-field`: w 648, h 56, white bg, 1 px --c-text border,
    // radius 8, 16 px between fields.
    const container = await box(contact.locator('.container'));
    const fields = contact.locator('.c-form-field');
    await expect(fields).toHaveCount(3);
    const fieldBoxes = [];
    for (let index = 0; index < 3; index++) {
      fieldBoxes.push(await box(fields.nth(index)));
    }
    for (const [ index, field ] of fieldBoxes.entries()) {
      expectWithin(field.x, container.x, 2, `field ${index} x`);
      expectWithin(field.width, 648, 2, `field ${index} width`);
      expectWithin(field.height, 56, 1, `field ${index} height`);
    }
    expectWithin(
      fieldBoxes[1].y - (fieldBoxes[0].y + fieldBoxes[0].height),
      16,
      1,
      'gap between fields'
    );
    expect(await style(fields.first(), 'border-top-width')).toBe('1px');
    expect(await style(fields.first(), 'border-top-color')).toBe('rgb(99, 102, 107)');
    expect(await style(fields.first(), 'border-top-left-radius')).toBe('8px');
    expect(await style(fields.first(), 'background-color')).toBe('rgb(255, 255, 255)');

    // reference/screens/contact@1440.png: the title is left aligned at the
    // container's edge, unlike the centred mobile design.
    const heading = contact.locator('.c-section-heading');
    expect(await style(heading, 'text-align')).toBe('left');
    expectWithin((await box(heading)).x, container.x, 2, 'heading x');
    await expect(contact.locator('.c-section-heading__title')).toHaveText('CONTACT US');

    // Node map row 9: the 140 × 60 Submit button at the form column's left.
    const submit = contact.locator('button[data-contact-submit]');
    const submitBox = await box(submit);
    expectWithin(submitBox.x, container.x, 2, 'button x');
    expectWithin(submitBox.width, 140, 4, 'button width');
    expectWithin(submitBox.height, 60, 1, 'button height');
    expect(await style(submit, 'background-color')).toBe('rgb(0, 40, 85)');
    await expect(submit).toHaveText('Submit');

    // Node map row 9: the 380 px yellow divider 113 px after the form.
    const divider = contact.locator('.s-contact__divider');
    const dividerBox = await box(divider);
    expectWithin(dividerBox.x - container.x, 761, 2, 'divider x');
    expectWithin(dividerBox.width, 2, 0, 'divider width');
    expectWithin(dividerBox.height, 380, 2, 'divider height');
    expect(await style(divider, 'background-color')).toBe('rgb(255, 205, 3)');

    // §Components `media-contact`: the heading and its 75 px rule, then the
    // name, the role and the underlined email in --c-text.
    const media = contact.locator('.s-contact__media');
    expectWithin((await box(media)).x - container.x, 832, 2, 'media x');
    await expect(contact.locator('.s-contact__media-heading')).toHaveText('Media Inquiries');
    expect(await style(contact.locator('.s-contact__media-heading'), 'color')).toBe('rgb(0, 40, 85)');
    expect(await contact.locator('.s-contact__media-heading').evaluate((el) => {
      const rule = getComputedStyle(el, '::after');
      return `${rule.width} ${rule.height} ${rule.backgroundColor} ${rule.marginTop}`;
    })).toBe('75px 2px rgb(255, 205, 3) 10px');
    await expect(contact.locator('.s-contact__name')).toHaveText(MEDIA.name);
    await expect(contact.locator('.s-contact__role')).toHaveText(MEDIA.role);
    const email = contact.locator('.s-contact__email');
    await expect(email).toHaveText(MEDIA.email);
    await expect(email).toHaveAttribute('href', `mailto:${MEDIA.email}`);
  });

  test('stacks the centred form and Media Inquiries in one column at 375', async ({ page }) => {
    test.skip(page.viewportSize().width >= DESKTOP, 'the single column is the mobile design');

    await page.goto('/');
    const contact = section(page, 'contact');
    await expect(contact).toHaveCount(1);
    const width = page.viewportSize().width;

    const heading = contact.locator('.c-section-heading');
    expect(await style(heading, 'text-align')).toBe('center');
    expectWithin((await box(heading)).x + (await box(heading)).width / 2, width / 2, 2, 'heading centre');

    const fields = contact.locator('.c-form-field');
    await expect(fields).toHaveCount(3);
    for (let index = 0; index < 3; index++) {
      const field = await box(fields.nth(index));
      expectWithin(field.x, 14, 1, `field ${index} x`);
      expectWithin(field.width, 346, 2, `field ${index} width`);
      expectWithin(field.height, 56, 1, `field ${index} height`);
    }

    // reference/screens/contact@375.png: the 131 × 54 button is centred.
    const submit = contact.locator('button[data-contact-submit]');
    const submitBox = await box(submit);
    expectWithin(submitBox.width, 131, 4, 'button width');
    expectWithin(submitBox.height, 54, 1, 'button height');
    expectWithin(submitBox.x + submitBox.width / 2, width / 2, 2, 'button centre');

    // Media Inquiries follows the button, and the desktop divider is gone.
    const media = await box(contact.locator('.s-contact__media'));
    expect(media.y).toBeGreaterThan(submitBox.y + submitBox.height);
    await expect(contact.locator('.s-contact__divider')).toBeHidden();
    await expect(contact.locator('.s-contact__media-heading')).toHaveText('Media Inquiries');
    await expect(contact.locator('.s-contact__email')).toHaveText(MEDIA.email);
  });

  test('shows the three labelled, required fields and the Global areas', async ({ page }) => {
    await page.goto('/');
    const contact = section(page, 'contact');

    // §Accessibility: the Figma placeholders are real labels, and required is
    // marked with `*` plus `aria-required`.
    await expect(contact.locator('label.c-form-field__label')).toHaveText([
      'Area of interest*',
      'Full name*',
      'Email*'
    ]);
    await expect(contact.locator('select[name=areaOfInterest]')).toHaveAttribute('aria-required', 'true');
    await expect(contact.locator('input[name=fullName]')).toHaveAttribute('aria-required', 'true');
    await expect(contact.locator('input[name=email]')).toHaveAttribute('aria-required', 'true');

    // Q-10: the select lists the Global areas of interest.
    await expect(contact.locator('select[name=areaOfInterest] option')).toHaveText([
      '',
      'Option A',
      'Option B',
      'Option C'
    ]);

    // The label floats to the top of the box once the field has a value, so it
    // stays visible after typing instead of vanishing like a placeholder.
    await page.fill('input[name=fullName]', 'Ada Lovelace');
    const label = contact.locator('label[for$="-name"]');
    await expect(label).toBeVisible();
    const labelBox = await box(label);
    const fieldBox = await box(contact.locator('.c-form-field').nth(1));
    expect(labelBox.y + labelBox.height).toBeLessThan(fieldBox.y + fieldBox.height / 2);
    await expect(contact.locator('input[name=fullName]')).toHaveValue('Ada Lovelace');
  });

  test('submits with JavaScript, announces success and stores one submission', async ({ page }, testInfo) => {
    const email = `ada+${testInfo.project.name}@example.com`;
    await page.goto('/');
    await page.waitForTimeout(HUMAN_DELAY);
    await fillValidForm(page, email);

    const contact = section(page, 'contact');
    const status = contact.locator('[data-contact-status]');
    await expect(status).toHaveAttribute('role', 'status');
    await contact.locator('button[data-contact-submit]').click();

    // The live region carries the Global success message and the page did not
    // reload: the fields are reset and the URL still has no query string.
    await expect(status).toHaveText('Thank you. We will be in touch.');
    await expect(page.locator('input[name=fullName]')).toHaveValue('');
    await expect(page.locator('input[name=email]')).toHaveValue('');
    expect(new URL(page.url()).search).toBe('');

    // reference/spec/03-backend.md §7: exactly one submission is stored.
    const submissions = await storedSubmissions(page, email);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({
      areaOfInterest: 'option-b',
      fullName: 'Ada Lovelace',
      email
    });
  });

  test('shows the field error for an invalid email and keeps it accessible', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(HUMAN_DELAY);
    await fillValidForm(page, 'not-an-email');

    const contact = section(page, 'contact');
    await contact.locator('button[data-contact-submit]').click();

    const emailField = page.locator('input[name=email]');
    await expect(emailField).toHaveAttribute('aria-invalid', 'true');
    await expect(emailField).toHaveAttribute('aria-describedby', /-email-error$/);
    await expect(page.locator('[data-contact-error=email]')).toHaveText('Enter a valid email address.');
    await expect(contact.locator('[data-contact-status]')).toHaveText('Please check the highlighted fields.');
    // The first invalid field takes focus, so a keyboard visitor lands on it.
    expect(await page.evaluate(() => document.activeElement?.name)).toBe('email');

    await checkA11y(page, 'section.s-contact');
  });

  test('works without JavaScript and lands on the success message', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the redirect is width independent; one run keeps within the rate limit');

    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: {
        width: 1440,
        height: 900
      }
    });
    const page = await context.newPage();
    await page.goto('/');
    await page.waitForTimeout(HUMAN_DELAY);
    await fillValidForm(page, `no-script+${testInfo.project.name}@example.com`);

    await page.click('button[data-contact-submit]');
    await page.waitForURL(/\/\?sent=1#contact$/);

    // reference/spec/03-backend.md §7 step 6: the service redirects to
    // `/?sent=1#contact` and the section shows the success message.
    expect(new URL(page.url()).pathname).toBe('/');
    expect(new URL(page.url()).search).toBe('?sent=1');
    expect(new URL(page.url()).hash).toBe('#contact');
    await expect(page.locator('[data-contact-status]')).toHaveText('Thank you. We will be in touch.');
    await context.close();
  });

  test('has no serious or critical axe violations', async ({ page }) => {
    await page.goto('/');
    await checkA11y(page, 'section.s-contact');
  });
});
