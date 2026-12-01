// Security headers — reference/spec/03-backend.md §9: helmet-style headers on
// every response, with a Content-Security-Policy that allows only the site's
// own origin plus the video providers and thumbnail hosts the page may use.
//
// The same middleware gzips/brotlis text responses. Without it the HTML and
// the CSS bundle go out uncompressed (about 100 KB on the first load), which is
// what the LCP budget in reference/spec/04-frontend.md is measured against. It
// sorts before `@apostrophecms/asset` so the fingerprinted CSS and JS are
// compressed as well as the page.
//
// Apostrophe renders no inline script: it hands the browser its configuration
// through the body's `data-apos` attribute. The few inline styles are style
// attributes (the hero gradient opacity, the collage slots and the carousel
// progress thumb), so `style-src` has to allow them; scripts stay on `'self'`.
//
// The dev server is served under the site's own origin at `/__vite`, so `'self'`
// covers it. HMR adds a WebSocket connection, which `'self'` does not match in
// every browser, so development mode also allows the `ws:` scheme. Production
// never gets that allowance.
import compression from 'compression';

const CSP_DIRECTIVES = {
  'default-src': [ '\'self\'' ],
  'base-uri': [ '\'self\'' ],
  'object-src': [ '\'none\'' ],
  'frame-ancestors': [ '\'self\'' ],
  'form-action': [ '\'self\'' ],
  'script-src': [ '\'self\'' ],
  'style-src': [ '\'self\'', '\'unsafe-inline\'' ],
  'img-src': [ '\'self\'', 'data:', 'blob:', 'https://i.ytimg.com', 'https://i.vimeocdn.com' ],
  'font-src': [ '\'self\'' ],
  'media-src': [ '\'self\'' ],
  // §9: the video players may be framed and nothing else. `video-embed.js`
  // builds YouTube's no-cookie player at `www.youtube-nocookie.com`.
  'frame-src': [
    'https://youtube-nocookie.com',
    'https://www.youtube-nocookie.com',
    'https://player.vimeo.com'
  ],
  'connect-src': [ '\'self\'' ]
};

function contentSecurityPolicy() {
  const devOnly = process.env.NODE_ENV !== 'production' ? [ 'ws:' ] : [];
  return Object.entries(CSP_DIRECTIVES)
    .map(([ name, sources ]) => {
      const all = name === 'connect-src' ? [ ...sources, ...devOnly ] : sources;
      return `${name} ${all.join(' ')}`;
    })
    .join('; ');
}

export default {
  options: {
    session: {
      // Set SESSION_SECRET in production. The fallback is for local and sandbox runs.
      secret: process.env.SESSION_SECRET || 'organo-ri-dev-only-secret'
    }
  },
  middleware(self) {
    return {
      // Text responses leave the server uncompressed without this; the HTML and
      // the CSS bundle are the largest bytes before first paint. `before` the
      // asset module's static handler so the fingerprinted CSS and JS are
      // compressed too.
      compression: {
        before: '@apostrophecms/asset',
        middleware: compression()
      },
      securityHeaders(req, res, next) {
        // Helmet drops Express's version banner; nothing needs it.
        self.apos.app.disable('x-powered-by');
        res.setHeader('Content-Security-Policy', contentSecurityPolicy());
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=()');
        next();
      }
    };
  }
};
