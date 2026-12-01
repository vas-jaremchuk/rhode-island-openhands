// Hero preload — reference/spec/04-frontend.md §Performance budget: the hero
// background is preloaded, so `views/layout.jsx` has to find the widget that
// owns it in the page's `main` area.
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { heroBackground } from '../../lib/hero-preload.js';

const attachment = {
  _id: 'attachment',
  extension: 'webp'
};
const background = {
  _id: 'image',
  attachment
};

describe('hero preload', () => {
  it('finds the hero background among the page area widgets', () => {
    const page = {
      main: {
        items: [
          { type: 'facility' },
          {
            type: 'hero',
            _background: [ background ]
          },
          { type: 'impact' }
        ]
      }
    };
    assert.equal(heroBackground(page), background);
  });

  it('finds nothing when the page has no hero or the hero has no background', () => {
    assert.equal(heroBackground(), null);
    assert.equal(heroBackground({}), null);
    assert.equal(heroBackground({ main: {} }), null);
    assert.equal(heroBackground({ main: { items: [ { type: 'facility' } ] } }), null);
    assert.equal(heroBackground({ main: { items: [ { type: 'hero' } ] } }), null);
    assert.equal(heroBackground({
      main: {
        items: [ {
          type: 'hero',
          _background: []
        } ]
      }
    }), null);
  });

  it('ignores a hero image that has not finished uploading', () => {
    const page = {
      main: {
        items: [ {
          type: 'hero',
          _background: [ { _id: 'image' } ]
        } ]
      }
    };
    assert.equal(heroBackground(page), null);
  });
});
