/* global apos */
// Community feed player — reference/spec/04-frontend.md §JavaScript (widget
// players): the section is the shared scroll-snap carousel, so the player only
// hands the track to `initCarousel`.
// `Modules/<module>/<path>` is Apostrophe's Vite alias for another module's
// `ui/src` folder; the widget player bundle cannot reach the asset bundle by
// relative path.
import { initCarousel } from 'Modules/asset/js/carousel.js';

export default () => {
  apos.util.widgetPlayers.communityFeed = {
    selector: '[data-community-feed]',
    player(el) {
      el.querySelectorAll('[data-carousel]').forEach(initCarousel);
    }
  };
};
