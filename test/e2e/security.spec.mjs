// Hardening — Task 27's CSP acceptance criterion: `/` sends a
// Content-Security-Policy (reference/spec/03-backend.md §9) and no inline
// script is blocked for an anonymous visitor or a logged-in editor. The e2e
// suite runs with the dev server, which the policy also covers (same origin),
// so an editor's admin UI has to mount here or this test fails.
/* global window */
import {
  expect, test
} from '@playwright/test';

// Chromium reports a blocked resource as a console error that starts with
// "Refused to …" and names the violated directive. Any of them means the
// policy is too tight for something the page legitimately does.
const CSP_VIOLATION = /Content Security Policy|Refused to (?:load|execute|apply|connect|frame)/i;

function watchCspViolations(page) {
  const violations = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && CSP_VIOLATION.test(message.text())) {
      violations.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    if (CSP_VIOLATION.test(error.message)) {
      violations.push(error.message);
    }
  });
  return violations;
}

test.describe('security headers', () => {
  test('sends a CSP that only names the site and the video hosts', async ({ page }) => {
    const response = await page.goto('/');
    const csp = response.headers()['content-security-policy'];

    expect(csp, 'the page has a Content-Security-Policy').toBeTruthy();
    expect(csp).toContain('frame-ancestors \'self\'');

    const allowed = new Set([
      'https://youtube-nocookie.com',
      'https://www.youtube-nocookie.com',
      'https://player.vimeo.com',
      'https://i.ytimg.com',
      'https://i.vimeocdn.com'
    ]);
    const origins = csp.match(/https?:\/\/[^\s;]+/g) || [];
    expect(origins.filter((origin) => !allowed.has(origin))).toEqual([]);
    for (const origin of [
      'https://www.youtube-nocookie.com',
      'https://player.vimeo.com',
      'https://i.ytimg.com',
      'https://i.vimeocdn.com'
    ]) {
      expect(origins).toContain(origin);
    }
  });

  test('loads the anonymous page without a CSP violation', async ({ page }) => {
    const violations = watchCspViolations(page);
    const response = await page.goto('/');
    expect(response.status()).toBe(200);
    await page.waitForLoadState('networkidle');

    expect(violations).toEqual([]);
  });

  // The editor's page loads two extra bundles and mounts the admin UI and the
  // widget add/edit controls, so it exercises far more of the policy than the
  // anonymous page does.
  test('loads the editing UI without a CSP violation', async ({ page }) => {
    const violations = watchCspViolations(page);
    await page.goto('/');

    const login = await page.request.post('/api/v1/@apostrophecms/login/login', {
      data: {
        username: 'admin',
        password: 'admin',
        session: true
      }
    });
    expect(login.ok(), 'the admin logs in').toBeTruthy();

    const response = await page.goto('/');
    expect(response.status()).toBe(200);
    // The dev server keeps its HMR connection open, so `networkidle` never
    // settles; the admin bar appearing is the sign the editor bundles ran.
    await expect(page.locator('#apos-admin-bar')).toBeVisible({ timeout: 15000 });

    expect(await page.evaluate(() => window.apos?.login?.user?.username)).toBe('admin');
    await expect(page.locator('.apos-area').first()).toBeAttached();
    expect(await page.locator('#apos-admin-bar').evaluate((bar) => bar.children.length)).toBeGreaterThan(0);
    expect(violations).toEqual([]);
  });
});
