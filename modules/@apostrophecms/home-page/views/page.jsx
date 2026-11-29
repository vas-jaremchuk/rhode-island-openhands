// The home page is the one-page site: the `main` area holds the section
// widgets in Figma order (reference/spec/03-backend.md §3). The starter's
// welcome content is gone, so the hero is the first thing under the header and
// the page has exactly one h1 (reference/spec/04-frontend.md §Templates).

export default function ({ page }, { Extend, Area }) {
  return (
    <Extend
      templateName='layout.jsx'
      main={<Area doc={page} name='main' />}
    />
  );
}
