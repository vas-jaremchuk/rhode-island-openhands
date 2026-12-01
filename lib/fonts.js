// Self-hosted fonts — reference/spec/04-frontend.md §Performance budget
// ("LCP < 2.5 s", "fonts with `size-adjust` fallbacks") and
// reference/spec/02-design-system.md §Typography.
//
// The three WOFF2 files are bundled by the asset build under content-hashed
// names, so their URLs are not known until the build has run. They are read
// back from the build manifest, which Apostrophe keeps on
// `apos.asset.currentBuildManifest` (and in `public/apos-frontend/<namespace>/
// .manifest.json`). The layout preloads them so the browser starts the
// downloads while it parses the head, instead of waiting for the stylesheet.
import path from 'node:path';

// Basenames come from `_fonts.scss`; the hash follows the family name.
export const SITE_FONTS = [
  {
    family: 'Roboto',
    file: 'roboto-latin-wght-normal'
  },
  {
    family: 'Roboto Condensed',
    file: 'roboto-condensed-latin-wght-normal'
  },
  {
    family: 'Libre Franklin',
    file: 'libre-franklin-latin-wght-normal'
  }
];

// Asset paths (relative to the asset base URL, e.g. `assets/roboto-…woff2`)
// for every font the build produced. `entrypoints` is
// `apos.asset.currentBuildManifest.entrypoints`; an entry without a manifest
// (the dev server, or a site that has never been built) contributes nothing.
export function fontAssets(entrypoints = []) {
  const assets = entrypoints
    .flatMap((entrypoint) => entrypoint?.manifest?.files?.assets || [])
    .filter((asset) => typeof asset === 'string');
  return SITE_FONTS
    .map(({ file }) => assets.find((asset) => {
      const basename = path.basename(asset);
      return basename.endsWith('.woff2') &&
        basename.startsWith(`${file}-`);
    }))
    .filter(Boolean);
}
