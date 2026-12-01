// The one-page site has a single page type: the Home page
// (reference/spec/03-backend.md §3).
//
// Anonymous responses are cached for five minutes
// (reference/spec/01-architecture.md §Caching); Apostrophe sets
// `Cache-Control: max-age=300` for them and `no-store` for a visitor with a
// session, so the editor always sees the current draft.
export default {
  options: {
    cache: {
      page: {
        maxAge: 300
      }
    },
    types: [
      {
        name: '@apostrophecms/home-page',
        label: 'Home'
      }
    ]
  }
};
