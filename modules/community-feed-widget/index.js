// From our community — reference/spec/03-backend.md §6
// (`community-feed-widget`) and reference/spec/02-design-system.md node map
// row 4.
//
// The section shows one large LinkedIn post card at a time, with the next one
// peeking. `mode` chooses between the newest published posts (`latest`, the
// seeded state) and an editor-picked list (`manual`, the `_posts`
// relationship). The posts are loaded on the server in `load`, so a draft is
// never shown to an anonymous visitor (reference/spec/03-backend.md §6).
import {
  anchor, sectionHeading
} from '../../lib/fields.js';

// The `limit` field range and default from reference/spec/03-backend.md §6.
const DEFAULT_LIMIT = 6;
const MIN_LIMIT = 1;
const MAX_LIMIT = 12;

// `latest` asks the database for at most `limit` posts. The schema enforces the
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
    label: 'From our community',
    className: false
  },
  fields: {
    add: {
      ...sectionHeading({ align: 'left' }),
      mode: {
        type: 'select',
        label: 'Posts',
        help: 'Latest shows the newest published posts. Manual shows the posts you pick below.',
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
        label: 'Number of posts',
        help: 'How many of the latest posts to show, from 1 to 12.',
        min: MIN_LIMIT,
        max: MAX_LIMIT,
        def: DEFAULT_LIMIT,
        if: {
          mode: 'latest'
        }
      },
      _posts: {
        type: 'relationship',
        label: 'Posts',
        help: 'The posts to show, in order. Used when Posts is "Manual selection".',
        withType: 'community-post',
        max: MAX_LIMIT,
        if: {
          mode: 'manual'
        }
      },
      ...anchor()
    },
    group: {
      basics: {
        label: 'Community feed',
        fields: [
          'eyebrow',
          'title',
          'headingLevel',
          'align',
          'mode',
          'limit',
          '_posts',
          'anchor'
        ]
      }
    }
  },
  methods(self) {
    return {
      // Runs for every request, including the editor preview. Relationships are
      // joined with `req`, so draft and published mode both apply
      // (reference/spec/03-backend.md §6, "The `load` step ... so drafts are
      // hidden from the public and visible in edit mode").
      async load(req, widgets) {
        await self.apos.schema.relate(req, self.schema, widgets, undefined);
        const global = req.data.global ||
          await self.apos.modules['@apostrophecms/global'].findGlobal(req);
        const fallbackAvatar = global?._defaultAvatar?.[0] || null;
        for (const widget of widgets) {
          const posts = widget.mode === 'manual'
            ? (widget._posts || [])
            : await self.apos.modules['community-post']
              .find(req, {})
              .sort({ postedAt: -1 })
              .limit(clampLimit(widget.limit))
              .toArray();
          // `community-post._avatar` falls back to the Global default avatar
          // (reference/spec/03-backend.md §5). Copy the post so the fallback
          // never leaks onto the piece another widget may render.
          widget._feedPosts = posts.map((post) => post._avatar?.length
            ? post
            : {
              ...post,
              _avatar: fallbackAvatar ? [ fallbackAvatar ] : []
            });
        }
      }
    };
  }
};
