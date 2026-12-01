import { defineConfig } from '@playwright/test';
import base from './playwright.config.js';

// §Layout `md` (768 – 1199): the mobile structure with a wider container and
// 2-up cards. The two tablet viewports from the Task's acceptance criteria sit
// beside the two design widths so every section has a baseline at each width.
const TABLET_PROJECTS = [
  {
    name: 'tablet',
    use: {
      viewport: {
        width: 768,
        height: 1024
      }
    }
  },
  {
    name: 'tablet-wide',
    use: {
      viewport: {
        width: 1024,
        height: 768
      }
    }
  }
];

// The visual baselines live in `test/visual`, which the e2e config's `testDir`
// (`test/e2e`) excludes. Everything else — the design widths, the system
// Chromium and the throwaway seeded server — is the e2e configuration.
export default defineConfig({
  ...base,
  testDir: 'test/visual',
  projects: [ ...base.projects, ...TABLET_PROJECTS ],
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
