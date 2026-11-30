import { defineConfig } from '@playwright/test';
import base from './playwright.config.js';

// The visual baselines live in `test/visual`, which the e2e config's `testDir`
// (`test/e2e`) excludes. Everything else — the two design widths, the system
// Chromium and the throwaway seeded server — is the e2e configuration.
export default defineConfig({
  ...base,
  testDir: 'test/visual',
  expect: {
    ...base.expect,
    // reference/spec/05-sandbox-and-qa.md §Visual: 3% pixel tolerance; fonts
    // render slightly differently between machines.
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.03,
      animations: 'disabled',
      caret: 'hide'
    }
  }
});
