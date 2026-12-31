import {expect, it} from 'vitest';
import {dayLog, pagesToCheck, pagesToRequest, report, type IndexState} from '@/lib/search-index';

const at = (path: string) => `https://www.thriftly.xyz${path}`;
const NOW = '2027-01-10T12:00:00.000Z';
const urls = [at('/stores/a'), at('/es/goodwill'), at('/goodwill'), at('/'), at('/goodwill/state/ohio')];
const page = (checkedAt: string, indexed: boolean, more = {}) => ({checkedAt, indexed, state: indexed ? 'Submitted and indexed' : 'Discovered', ...more});

it('checks new pages first, then missing ones, and leaves indexed ones for a month', () => {
  const state: IndexState = {days: [], pages: {[at('/')]: page('2027-01-09T00:00:00Z', true), [at('/goodwill')]: page('2027-01-08T00:00:00Z', false), [at('/stores/a')]: page('2027-01-07T00:00:00Z', false)}};
  expect(pagesToCheck(urls, state, NOW)).toEqual([at('/goodwill/state/ohio'), at('/es/goodwill'), at('/stores/a'), at('/goodwill')]);
  expect(pagesToCheck(urls, state, NOW, 1)).toHaveLength(1);
  expect(pagesToCheck(urls, state, '2027-03-01T00:00:00Z')).toContain(at('/'));
});
it('offers the most useful missing pages once, never translations', () => {
  const missing = Object.fromEntries(urls.map(url => [url, page('2027-01-09T00:00:00Z', false)]));
  expect(pagesToRequest(urls, {days: [], pages: missing}, NOW)).toEqual([at('/'), at('/goodwill'), at('/goodwill/state/ohio'), at('/stores/a')]);
  missing[at('/')] = page('2027-01-09T00:00:00Z', false, {suggestedAt: '2027-01-05T00:00:00Z'});
  expect(pagesToRequest(urls, {days: [], pages: missing}, NOW, 1)).toEqual([at('/goodwill')]);
});
it('logs what changed and says when every page is in', () => {
  const before = {[at('/')]: page('2027-01-01T00:00:00Z', false)}, after = Object.fromEntries(urls.map(url => [url, page(NOW, true)]));
  const day = dayLog(urls, before, after, urls, NOW);
  expect(day).toMatchObject({pages: 5, checked: 5, known: 5, indexed: 5, newlyIndexed: 5, dropped: 0});
  expect(report(urls, {pages: after, days: [day]}, [])).toContain('Every page is in Google.');
});
