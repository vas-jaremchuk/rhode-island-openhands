import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import apostrophe from 'apostrophe';

// The site runs on SQLite (no database server). `.env` is not committed, so fall
// back to the project's database file; staging and production set APOS_DB_URI.
process.env.APOS_DB_URI ??= 'sqlite://data/site.db';

// The module registry lives here so `node app` and the server test harness
// (`test/server/helpers.mjs`, which boots these modules programmatically) share
// one list. New modules are still registered in this file.
export const aposOptions = {
  root: import.meta,
  shortName: 'organo-ri',
  modules: {
    // Apostrophe module configuration
    // *******************************
    //
    // Most configuration occurs in the respective modules' directories.
    // Any module that is not present by default in Apostrophe must at least
    // have a minimal configuration here to turn it on: `moduleName: {}`
    '@apostrophecms/rich-text-widget': {
      options: {
        className: 'bp-rich-text'
      }
    },
    '@apostrophecms/image-widget': {
      options: {
        className: 'bp-image-widget'
      }
    },
    '@apostrophecms/video-widget': {
      options: {
        className: 'bp-video-widget'
      }
    },
    // The media library accepts SVG (logos, the 100-year lock-up) and
    // sanitizes every SVG on upload.
    '@apostrophecms/attachment': {},
    // Header and SEO settings for the site chrome (reference/spec/03-backend.md §4).
    '@apostrophecms/global': {},
    // Contact notification email (reference/spec/03-backend.md §7). SMTP_URL is
    // a nodemailer connection URL; without it the JSON transport keeps local
    // runs self-contained and the contact form logs that nothing was delivered.
    '@apostrophecms/email': {
      options: {
        from: process.env.SMTP_FROM ||
          '"Organogenesis Rhode Island" <noreply@organo-ri.local>',
        nodemailer: process.env.SMTP_URL || {
          jsonTransport: true
        }
      }
    },
    // Accepts contact form submissions, stores them and sends the email.
    'contact-form': {},
    // `asset` supports the project's build for client-side assets.
    asset: {},
    // Vite bundles client-side assets and provides hot module reloading.
    '@apostrophecms/vite': {},
    'default-page': {},
    'nested-layout-widget': {},
    'nested-column-widget': {},
    // News & Events pieces the news section lists (reference/spec/03-backend.md §5).
    'news-item': {},
    // Community posts the community section lists (reference/spec/03-backend.md §5).
    'community-post': {},
    // College partner logos for the education section
    // (reference/spec/03-backend.md §5).
    'college-partner': {},
    // Contact form submissions, private to admins and editors
    // (reference/spec/03-backend.md §5).
    'contact-submission': {},
    // Section widgets (reference/spec/03-backend.md §6). Each renders one
    // `<section class="s-<name>">` of the one-page home page.
    'hero-widget': {},
    'feature-section-widget': {},
    'impact-widget': {},
    'community-feed-widget': {},
    'news-feed-widget': {},
    'careers-widget': {},
    // The navy About section with the logo-mark watermark and yellow-outline
    // button (reference/spec/03-backend.md §6).
    'about-widget': {},
    // The contact form and Media Inquiries block (reference/spec/03-backend.md
    // §6), served by the `contact-form` service.
    'contact-widget': {},
    // CLI tasks that build the demo content (`site:seed`, `site:reset`).
    site: {}
  }
};

// Only start the site when this file is the entry point (`node app`, `npm run dev`,
// `node app <task>`). Importing it for the options must not boot a second instance.
const entryUrl = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (entryUrl === import.meta.url || entryUrl + '.js' === import.meta.url) {
  apostrophe(aposOptions);
}
