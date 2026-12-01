// Hardening — the acceptance criteria of Task 27:
// reference/spec/03-backend.md §9 (security headers, CSP origins) and
// reference/spec/01-architecture.md §Caching (five-minute page cache). Also
// pins the responsive `Picture` contract from reference/spec/04-frontend.md
// §Templates: every image carries `sizes`, `srcset` and intrinsic dimensions.
import assert from 'node:assert/strict';
import { request } from 'node:http';
import {
  after, before, describe, it
} from 'mocha';
import { fontAssets } from '../../lib/fonts.js';
import {
  createJar, login, startApos, testDbPath
} from './helpers.mjs';

const ALLOWED_ORIGINS = new Set([
  'https://youtube-nocookie.com',
  'https://www.youtube-nocookie.com',
  'https://player.vimeo.com',
  'https://i.ytimg.com',
  'https://i.vimeocdn.com'
]);

function header(response, name) {
  return response.headers.get(name);
}

function cspDirectives(csp) {
  return Object.fromEntries(
    csp.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
      const [ name, ...sources ] = part.split(/\s+/);
      return [ name, sources ];
    })
  );
}

// Node's fetch decompresses transparently, so the header has to be read from a
// raw HTTP response.
function rawGet(url) {
  return new Promise((resolve, reject) => {
    const req = request(url, { headers: { 'accept-encoding': 'gzip' } }, (res) => {
      res.resume();
      res.on('end', () => resolve(res));
    });
    req.on('error', reject);
    req.end();
  });
}

function pictureMarkup(html) {
  return html.match(/<img class="c-picture"[^>]*>/g) || [];
}

describe('hardening', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;

  const assetModule = () => site.apos.modules['@apostrophecms/asset'];
  const srcEntry = () => assetModule().currentBuildManifest.entrypoints
    .find((entry) => entry.name === 'src');

  before(async () => {
    site = await startApos({ db });
    await site.apos.task.invoke('site:seed');
  });

  after(async () => {
    await site.stop();
  });

  describe('security headers', () => {
    it('sets a Content-Security-Policy that allows only the site and the video hosts', async () => {
      const response = await fetch(`${site.url}/`);
      const csp = header(response, 'content-security-policy');

      assert.ok(csp, '/ sends a Content-Security-Policy');
      const directives = cspDirectives(csp);

      assert.deepEqual(directives['frame-ancestors'], [ '\'self\'' ]);
      assert.deepEqual(directives['object-src'], [ '\'none\'' ]);
      assert.deepEqual(directives['script-src'], [ '\'self\'' ]);

      // Every external origin in the policy is one of the four allowed hosts.
      const origins = csp.match(/https?:\/\/[^\s;]+/g) || [];
      for (const origin of origins) {
        assert.ok(ALLOWED_ORIGINS.has(origin), `${origin} is an allowed origin`);
      }
      for (const origin of [
        'https://www.youtube-nocookie.com',
        'https://player.vimeo.com',
        'https://i.ytimg.com',
        'https://i.vimeocdn.com'
      ]) {
        assert.ok(origins.includes(origin), `the policy allows ${origin}`);
      }
      assert.deepEqual(directives['frame-src'], [
        'https://youtube-nocookie.com',
        'https://www.youtube-nocookie.com',
        'https://player.vimeo.com'
      ]);
    });

    it('adds the helmet-style companion headers and drops the Express banner', async () => {
      const response = await fetch(`${site.url}/`);
      assert.equal(header(response, 'x-content-type-options'), 'nosniff');
      assert.equal(header(response, 'x-frame-options'), 'SAMEORIGIN');
      assert.equal(header(response, 'referrer-policy'), 'strict-origin-when-cross-origin');
      assert.equal(header(response, 'permissions-policy'), 'camera=(), geolocation=(), microphone=()');
      assert.equal(header(response, 'x-powered-by'), null);
    });
  });

  describe('compression', () => {
    it('compresses the page before it leaves the server', async () => {
      const page = await rawGet(`${site.url}/`);
      assert.match(
        page.headers['content-encoding'] || '',
        /^(gzip|br)$/,
        'the page is compressed'
      );
      assert.match(page.headers.vary || '', /accept-encoding/i);
    });
  });

  describe('page cache', () => {
    it('serves a repeated anonymous request from the five-minute page cache', async () => {
      const first = await fetch(`${site.url}/`);
      const second = await fetch(`${site.url}/`);

      assert.equal(first.status, 200);
      assert.equal(second.status, 200);
      assert.equal(header(second, 'cache-control'), 'max-age=300');
    });

    it('never gives a logged-in editor the anonymous cached response', async () => {
      const jar = await login(site.url, 'admin', 'admin');
      const response = await jar.get('/');
      assert.equal(response.status, 200);
      // The admin bar answers `no-cache` for a page the editor can edit;
      // Apostrophe's own cache would answer `no-store` for the session.
      assert.ok(
        [ 'no-cache', 'no-store' ].includes(header(response, 'cache-control')),
        `Cache-Control is ${header(response, 'cache-control')}`
      );
    });

    it('keeps caching a visitor whose only cookie is the anonymous CSRF cookie', async () => {
      const jar = createJar(site.url);
      await jar.get('/');
      const response = await jar.get('/');
      assert.equal(header(response, 'cache-control'), 'max-age=300');
    });
  });

  describe('responsive images', () => {
    it('gives every Picture a sizes attribute, intrinsic dimensions and alt text', async () => {
      const html = await (await fetch(`${site.url}/`)).text();
      const pictures = pictureMarkup(html);
      assert.ok(pictures.length > 0, 'the page renders pictures');

      for (const picture of pictures) {
        assert.match(picture, /\ssizes="[^"]+"/, picture);
        assert.match(picture, /\salt="/, picture);
        // An SVG attachment has no intrinsic pixel size, so only raster images
        // can carry width and height.
        if (!/\.svg"/.test(picture)) {
          assert.match(picture, /\swidth="\d+"/, picture);
          assert.match(picture, /\sheight="\d+"/, picture);
        }
      }
    });

    it('serves raster images from a srcset, with several widths for the large ones', async () => {
      const html = await (await fetch(`${site.url}/`)).text();
      const raster = pictureMarkup(html).filter((picture) => !/\.svg"/.test(picture));
      assert.ok(raster.length > 0, 'the page renders raster pictures');

      for (const picture of raster) {
        assert.match(picture, /\ssrcset="[^"]+"/, picture);
      }
      assert.ok(
        raster.some((picture) => /\ssrcset="[^"]+,/.test(picture)),
        'at least one image offers several widths'
      );
    });

    it('serves the hero background as WebP, the LCP image', async () => {
      const html = await (await fetch(`${site.url}/`)).text();
      const hero = pictureMarkup(html).find((picture) => /hero-background/.test(picture));
      assert.ok(hero, 'the page renders the hero background');
      assert.match(hero, /hero-background[^"]*\.webp/, 'the hero background is WebP');
    });

    it('preloads the hero background with the image\'s own srcset and sizes', async () => {
      const html = await (await fetch(`${site.url}/`)).text();
      const preload = html.match(/<link rel="preload" as="image"[^>]*>/)?.[0];
      assert.ok(preload, 'the head preloads the hero background');
      assert.match(preload, /\sas="image"/);
      assert.match(preload, /imagesizes="100vw"/);

      const hero = pictureMarkup(html).find((picture) => /hero-background/.test(picture));
      const srcset = hero.match(/\ssrcset="([^"]+)"/)?.[1];
      assert.ok(srcset, 'the hero image has a srcset');
      assert.ok(preload.includes(`imagesrcset="${srcset}"`), 'the preload matches the image srcset');
    });
  });

  describe('font preloads', () => {
    it('preloads every WOFF2 the asset build produced', async () => {
      // `npm run setup` builds the assets; a checkout that has only been
      // installed has no manifest, so build it here the way a deploy would.
      if (!srcEntry()?.manifest?.files?.assets?.length) {
        await assetModule().build({ 'check-apos-build': false });
      }

      const assets = fontAssets(assetModule().currentBuildManifest.entrypoints);
      assert.equal(assets.length, 3, 'the build produced the three WOFF2 files');

      const html = await (await fetch(`${site.url}/`)).text();
      for (const asset of assets) {
        const href = site.apos.asset.url(`/${asset}`);
        assert.ok(
          html.includes(`rel="preload" as="font" type="font/woff2" href="${href}"`),
          `the page preloads ${asset}`
        );
      }
    });

    it('renders no preloads when the manifest lists no font assets', async () => {
      const entry = srcEntry();
      const original = entry?.manifest?.files?.assets;
      if (!entry) {
        return;
      }
      entry.manifest.files.assets = [];
      try {
        const html = await (await fetch(`${site.url}/`)).text();
        assert.doesNotMatch(html, /<link rel="preload" as="font"/);
      } finally {
        entry.manifest.files.assets = original;
      }
    });
  });
});
