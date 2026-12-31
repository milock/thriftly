export type Closure = 'permanent' | 'temporary';
export type StoreClosure = {storeId: string; closure: Closure; checkedAt: string};

/** Reads data/store-closures.json, which scripts/build-store-database.ts writes. Bad rows are skipped. */
export function parseStoreClosures(value: unknown): Map<string, Closure> {
  const records = (value as {records?: unknown} | null)?.records;
  return new Map((Array.isArray(records) ? records as Partial<StoreClosure>[] : [])
    .flatMap(row => typeof row?.storeId === 'string' && (row.closure === 'permanent' || row.closure === 'temporary') ? [[row.storeId, row.closure] as const] : []));
}
