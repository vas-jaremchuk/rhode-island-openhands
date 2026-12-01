// The hero background is the page's LCP element. Its `<img>` is discovered only
// after the render-blocking stylesheet, so `views/layout.jsx` preloads the same
// `srcset`/`sizes` in the head (reference/spec/04-frontend.md §Performance
// budget: "hero background preloaded ..."). The widget lives in the page's
// `main` area, so the layout finds it by the type the seed and the area options
// use (`modules/hero-widget`).
export function heroBackground(page) {
  const items = page?.main?.items;
  if (!Array.isArray(items)) {
    return null;
  }
  const hero = items.find((item) => item.type === 'hero');
  return hero?._background?.[0]?.attachment ? hero._background[0] : null;
}
