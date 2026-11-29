/* global apos */
// Facility / Education player — reference/spec/04-frontend.md §JavaScript
// (widget players): the video poster plays on click and the mobile collage is
// the shared scroll-snap carousel.
// `Modules/<module>/<path>` is Apostrophe's Vite alias for another module's
// `ui/src` folder; the widget player bundle cannot reach the asset bundle by
// relative path.
import { initCarousel } from 'Modules/asset/js/carousel.js';
import { initVideoEmbed } from 'Modules/asset/js/video-embed.js';

export default () => {
  apos.util.widgetPlayers.featureSection = {
    selector: '[data-feature-section]',
    player(el) {
      el.querySelectorAll('[data-video-embed]').forEach(initVideoEmbed);
      el.querySelectorAll('[data-carousel]').forEach(initCarousel);
    }
  };
};
