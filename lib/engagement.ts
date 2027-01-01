/** Which engagement event a link stands for. Pure, so it can be tested without a browser. */
export type LinkEvent = 'Directions' | 'Call' | 'Reviews' | 'Open map' | 'Store website' | 'Open store';

export function linkEvent(href: string, origin: string): LinkEvent | null {
  let url: URL;
  try { url = new URL(href, origin); } catch { return null; }
  if (url.protocol === 'tel:') return 'Call';
  if (url.hostname === 'www.google.com' && url.pathname.startsWith('/maps/dir')) return 'Directions';
  if (url.hostname === 'www.google.com' && url.pathname.startsWith('/maps/search')) return 'Reviews';
  if (url.origin === origin && /^\/(?:[a-z]{2}(?:-[A-Za-z]+)?\/)?search$/.test(url.pathname)) return 'Open map';
  if (url.origin === origin && /^\/(?:[a-z]{2}(?:-[A-Za-z]+)?\/)?stores\/./.test(url.pathname)) return 'Open store';
  return null;
}

/** The kind of page, never the search itself: no address, coordinates or typed text. */
export function pageKind(pathname: string): string {
  const path = pathname.replace(/^\/(?:es|zh-Hans|zh-Hant|tl|vi|ar)(?=\/|$)/, '') || '/';
  if (path === '/') return 'home';
  if (path === '/search') return 'search';
  if (/^\/(?:goodwill|thrift-stores)\/state\//.test(path)) return 'state';
  if (/^\/stores\//.test(path)) return 'store';
  if (/^\/[^/]+\/[^/]+/.test(path)) return 'city';
  return 'other';
}
