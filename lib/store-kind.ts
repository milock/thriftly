import type {ScoredStore} from '@/lib/types';

/** What a visitor can show on its own: thrift and every other resale shop, or antique stores. */
export const STORE_KINDS = ['thrift', 'antique'] as const;
export type StoreKind = typeof STORE_KINDS[number];

/** By the main heading of the listing. A shop with no heading is one of the thrift stores we always had. */
export const storeKind = (store: Pick<ScoredStore, 'category'>): StoreKind => /^antique /i.test(store.category ?? '') ? 'antique' : 'thrift';
export const isThrift = (store: Pick<ScoredStore, 'category'>): boolean => storeKind(store) === 'thrift';
export const parseKind = (value: unknown): StoreKind | null => STORE_KINDS.find(kind => kind === value) ?? null;
