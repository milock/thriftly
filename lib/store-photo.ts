import type {ScoredStore} from '@/lib/types';

// Safe for client components. Photos live in our own public store: scripts/upload-photos.mjs.
export const PHOTO_HOST = 'https://0bfritqgcvd3wwwp.public.blob.vercel-storage.com';
export const PHOTO_SIZE = {large: {width: 1080, height: 675}, small: {width: 384, height: 288}} as const;

export function storePhoto(store: Pick<ScoredStore, 'cid' | 'photo'>, size: keyof typeof PHOTO_SIZE): string | null {
  return store.photo && store.cid ? `${PHOTO_HOST}/${size}/${store.cid}.webp` : null;
}
