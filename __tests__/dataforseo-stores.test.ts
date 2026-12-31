import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {parseHours} from '@/lib/hours';
import {affordableRows, openingHours, run} from '../scripts/fetch-dataforseo-stores.mjs';

const span = (a: number, b: number) => [{open: {hour: a, minute: 0}, close: {hour: b, minute: 0}}];
describe('DataForSEO import', () => {
  it('writes hours our own parser reads', () => {
    const text = openingHours({monday: span(10, 15), tuesday: span(10, 15), wednesday: null, thursday: span(10, 15), friday: span(10, 15), saturday: span(9, 0), sunday: null});
    expect(text).toBe('Mo-Tu 10:00-15:00; We off; Th-Fr 10:00-15:00; Sa 09:00-24:00; Su off');
    const week = parseHours(text)!;
    expect(week[0]).toEqual([[600, 900]]); expect(week[2]).toEqual([]); expect(week[5]).toEqual([[540, 1440]]);
    expect(openingHours(null)).toBeUndefined();
  });
  it('never asks for more rows than the cap pays for', () => {
    expect(affordableRows(0.372)).toBe(1000); expect(affordableRows(0.012)).toBe(0); expect(affordableRows(0.1)).toBe(244);
  });
  it('stops at the cap and resumes with the saved token', async () => {
    const bodies: Record<string, unknown>[] = [];
    const fetcher = async (_: string, init: {body: string}) => {
      const [body] = JSON.parse(init.body); bodies.push(body); const page = bodies.length;
      return {json: async () => ({cost: 0.012 + body.limit * 0.00036, tasks: [{status_code: 20000, result: [{total_count: 25, offset_token: `t${page}`, items: Array.from({length: page === 3 ? 5 : body.limit}, (_, i) => ({place_id: `${page}-${i}`, title: 'Shop'}))}]}]})};
    };
    const base = {out: mkdtempSync(join(tmpdir(), 'dfs-')), name: 'x', auth: 'x', fetcher, pause: 0};
    const first = await run({...base, maxUsd: 0.012 + 10 * 0.00036});
    expect(first.state.done).toBe(false); expect(bodies).toHaveLength(1);
    const second = await run({...base, maxUsd: 1});
    expect(bodies[1]).toMatchObject({limit: 10, offset_token: 't1'});
    expect(second.state.stores).toHaveLength(25); expect(second.state.done).toBe(true);
  });
  it('waits out a refusal, then gives up with the code', async () => {
    let calls = 0;
    const refuse = {cost: 0, tasks: [{status_code: 40200, status_message: 'Payment Required.'}]};
    const page = {cost: 0.0156, tasks: [{status_code: 20000, result: [{total_count: 1, offset_token: null, items: [{place_id: 'a', title: 'Shop'}]}]}]};
    const base = {auth: 'x', pause: 0, maxUsd: 1, out: mkdtempSync(join(tmpdir(), 'dfs-'))};
    const ok = await run({...base, name: 'ok', fetcher: async () => ({json: async () => ++calls < 3 ? refuse : page})});
    expect(ok.state.stores).toHaveLength(1);
    calls = 0;
    await expect(run({...base, name: 'no', fetcher: async () => ({json: async () => { calls++; return refuse; }})})).rejects.toThrow('40200');
    expect(calls).toBe(5);
  });
});
