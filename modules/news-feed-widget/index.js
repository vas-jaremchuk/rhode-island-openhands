// News & Events — reference/spec/03-backend.md §6 (`news-feed-widget`) and
// reference/spec/02-design-system.md node map row 6.
//
// The section lists the newest published news items (or an editor-picked list)
// as cards. `mode` chooses between `latest` and `manual`; the items are loaded
// on the server in `load`, so a draft is never shown to an anonymous visitor
// (reference/spec/03-backend.md §6).
import {
  anchor, cta, sectionHeading
} from '../../lib/fields.js';

// The `limit` default from reference/spec/03-backend.md §6; the range matches
// the community feed, the other `latest`/`manual` section.
const DEFAULT_LIMIT = 3;
const MIN_LIMIT = 1;
const MAX_LIMIT = 12;

// `latest` asks the database for at most `limit` items. The schema enforces the
// range in the editor; `load` clamps anyway so a hand-written widget cannot
// request an unbounded page.
function clampLimit(value) {
  if (!Number.isInteger(value)) {
    return DEFAULT_LIMIT;
  }
  return Math.min(MAX_LIMIT, Math.max(MIN_LIMIT, value));
}

export default {
  extend: '@apostrophecms/widget-type',
  options: {
    label: 'News & events',
    className: false
  },
  fields: {
    add: {
      ...sectionHeading(),
      mode: {
        type: 'select',
        label: 'Items',
        help: 'Latest shows the newest published items. Manual shows the items you pick below.',
        choices: [
          {
            label: 'Latest published',
            value: 'latest'
          },
          {
            label: 'Manual selection',
            value: 'manual'
          }
        ],
        def: 'latest'
      },
      limit: {
        type: 'integer',
        label: 'Number of items',
        help: 'How many of the latest items to show, from 1 to 12.',
        min: MIN_LIMIT,
        max: MAX_LIMIT,
        def: DEFAULT_LIMIT,
        if: {
          mode: 'latest'
        }
      },
      _items: {
        type: 'relationship',
        label: 'Items',
        help: 'The items to show, in order. Used when Items is "Manual selection".',
        withType: 'news-item',
        max: MAX_LIMIT,
        if: {
          mode: 'manual'
        }
      },
      ...cta(),
      ...anchor()
    },
    group: {
      basics: {
        label: 'News & events',
        fields: [
          'eyebrow',
          'title',
          'headingLevel',
          'align',
          'mode',
          'limit',
          '_items',
          'cta',
          'anchor'
        ]
      }
    }
  },
  methods(self) {
    return {
      // Runs for every request, including the editor preview. Relationships are
      // joined with `req`, so draft and published mode both apply
      // (reference/spec/03-backend.md §6).
      async load(req, widgets) {
        await self.apos.schema.relate(req, self.schema, widgets, undefined);
        for (const widget of widgets) {
          if (widget.mode === 'manual') {
            // `_items` holds the joined relationship, in the editor's order.
            widget._items = widget._items || [];
            continue;
          }
          widget._items = await self.apos.modules['news-item']
            .find(req, {})
            .sort({ date: -1 })
            .limit(clampLimit(widget.limit))
            .toArray();
        }
      }
    };
  }
};
