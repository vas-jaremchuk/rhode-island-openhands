// Font preloads and metric-matched fallbacks — reference/spec/04-frontend.md
// §Performance budget: the three self-hosted WOFF2 files are preloaded from
// the build manifest, and each family has a `size-adjust` fallback so the swap
// from the fallback face does not shift the layout.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'mocha';
import { fontAssets, SITE_FONTS } from '../../lib/fonts.js';

const FONTS_SCSS = fileURLToPath(new URL('../../modules/asset/ui/src/scss/_fonts.scss', import.meta.url));
const TOKENS_SCSS = fileURLToPath(new URL('../../modules/asset/ui/src/scss/_tokens.scss', import.meta.url));

// What the production build's `.manifest.json` holds for the `src` entrypoint.
const BUILT_ASSETS = [
  'assets/roboto-latin-wght-normal-ccAYIvAh.woff2',
  'assets/roboto-condensed-latin-wght-normal-Cxzi1x1i.woff2',
  'assets/libre-franklin-latin-wght-normal-CLTz0ja0.woff2',
  'assets/src-CEj03C6M.css'
];

describe('font preloads', () => {
  it('finds every bundled font in the build manifest assets', () => {
    const entrypoints = [ {
      name: 'src',
      manifest: {
        files: {
          assets: BUILT_ASSETS
        }
      }
    } ];

    assert.deepEqual(fontAssets(entrypoints), [
      'assets/roboto-latin-wght-normal-ccAYIvAh.woff2',
      'assets/roboto-condensed-latin-wght-normal-Cxzi1x1i.woff2',
      'assets/libre-franklin-latin-wght-normal-CLTz0ja0.woff2'
    ]);
  });

  it('matches a family by its whole basename, not its prefix', () => {
    assert.deepEqual(fontAssets([ {
      manifest: {
        files: {
          assets: [ 'assets/roboto-condensed-latin-wght-normal-Cxzi1x1i.woff2' ]
        }
      }
    } ]), [ 'assets/roboto-condensed-latin-wght-normal-Cxzi1x1i.woff2' ]);
  });

  it('returns nothing before a build has produced a manifest', () => {
    assert.deepEqual(fontAssets(), []);
    assert.deepEqual(fontAssets([ {
      name: 'vite',
      manifest: { files: {} }
    } ]), []);
  });

  it('declares a size-adjust fallback for every family', async () => {
    const css = await readFile(FONTS_SCSS, 'utf8');
    for (const { family } of SITE_FONTS) {
      const face = new RegExp(
        `font-family: '${family} Fallback';[\\s\\S]*?size-adjust: [0-9.]+%;`
      );
      assert.match(css, face, `${family} has a metric-matched fallback`);
    }
  });

  it('puts each fallback next to its family in the font tokens', async () => {
    const css = await readFile(TOKENS_SCSS, 'utf8');
    assert.match(css, /--f-display: 'Roboto Condensed', 'Roboto Condensed Fallback'/);
    assert.match(css, /--f-body: Roboto, 'Roboto Fallback'/);
    assert.match(css, /--f-alt: 'Libre Franklin', 'Libre Franklin Fallback'/);
  });
});
