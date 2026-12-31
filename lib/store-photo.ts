import {storeSlug} from '@/lib/store-link';
import type {ScoredStore} from '@/lib/types';

// Safe for client components. Where the files are: lib/photo-host.ts.
export const PHOTO_SIZE = {large: {width: 1080, height: 675}, small: {width: 384, height: 288}} as const;

/**
 * A photo's address on this site: /photos/large/goodwill-253-n-bypass-35-alvin-tx-<cid>.webp.
 * Image search reads the words. The number at the end is what finds the file, so an address keeps
 * working after a store changes its name (rewrites in next.config.ts).
 */
export function storePhoto(store: Pick<ScoredStore, 'cid' | 'photo'> & Parameters<typeof storeSlug>[0], size: keyof typeof PHOTO_SIZE): string | null {
  return store.photo && store.cid ? `/photos/${size}/${storeSlug(store)}-${store.cid}.webp` : null;
}
