/** Where a visitor was in the results: kept with the history entry, so Back returns to it. */
export type SearchView = {open: string[]; top: number; view: 'list' | 'map'};

const KEY = 'thriftlySearch';

export function readSearchView(): SearchView | null {
  const saved: unknown = window.history.state?.[KEY];
  if (!saved || typeof saved !== 'object') return null;
  const {open, top, view} = saved as Partial<SearchView>;
  return {
    open: Array.isArray(open) ? open.filter(id => typeof id === 'string') : [],
    top: Number.isFinite(top) ? Math.max(0, top!) : 0,
    view: view === 'map' ? 'map' : 'list',
  };
}

/** Without `url` the address stays as it is. Next adds its own part of the state back by itself. */
export function writeSearchView(view: SearchView, url?: string): void {
  if (url === undefined) window.history.replaceState({[KEY]: view}, '');
  else window.history.replaceState({[KEY]: view}, '', url);
}
