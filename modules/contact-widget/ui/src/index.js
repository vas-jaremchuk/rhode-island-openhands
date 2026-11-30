/* global apos */
// Contact player — reference/spec/04-frontend.md §JavaScript (widget players):
// the form is enhanced by `contact-form.js`, so the player only hands it the
// form. `Modules/<module>/<path>` is Apostrophe's Vite alias for another
// module's `ui/src` folder; the widget player bundle cannot reach the asset
// bundle by relative path.
import { initContactForm } from 'Modules/asset/js/contact-form.js';

export default () => {
  apos.util.widgetPlayers.contact = {
    selector: '[data-contact]',
    player(el) {
      el.querySelectorAll('[data-contact-form]').forEach(initContactForm);
    }
  };
};
