import {expect, it} from 'vitest';
import {eventName, safeReferrer, safeUrl} from '@/lib/google-analytics';

it('never sends a searched place to Google', () => {
  const search = 'https://www.thriftly.xyz/es/search?lat=32.71571&lon=-117.16108&label=12+Elm+St&radius=5&utm_source=news#x';
  expect(safeUrl(search)).toBe('https://www.thriftly.xyz/es/search?utm_source=news');
  expect(safeReferrer(search, 'https://www.thriftly.xyz')).not.toMatch(/lat|lon|label|Elm/);
});
it('keeps outside referrers and survives an empty one', () => {
  expect(safeReferrer('https://www.google.com/', 'https://www.thriftly.xyz')).toBe('https://www.google.com/');
  expect(safeReferrer('', 'https://www.thriftly.xyz')).toBe('');
});
it('names events the way Google expects', () => expect(eventName('Store website')).toBe('store_website'));
