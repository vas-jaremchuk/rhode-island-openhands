/* global apos */
// Impact player — reference/spec/04-frontend.md §JavaScript (widget players):
// the poster is a button and clicking it swaps in the provider iframe.
// `Modules/<module>/<path>` is Apostrophe's Vite alias for another module's
// `ui/src` folder; the widget player bundle cannot reach the asset bundle by
// relative path.
import { initVideoEmbed } from 'Modules/asset/js/video-embed.js';

export default () => {
  apos.util.widgetPlayers.impact = {
    selector: '[data-s-impact]',
    player(el) {
      el.querySelectorAll('[data-video-embed]').forEach(initVideoEmbed);
    }
  };
};
