import {expect, it} from 'vitest';
import {eventName, isRealVisit, safeReferrer, safeUrl} from '@/lib/google-analytics';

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
it('counts only real visits to the live site', () => {
  const visit = {hostname: 'www.thriftly.xyz', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari/604.1', automated: false};
  expect(isRealVisit(visit)).toBe(true);
  expect(isRealVisit({...visit, automated: true})).toBe(false);
  for (const hostname of ['localhost', '127.0.0.1', 'goodwill-locator-git-x.vercel.app', 'thriftly.xyz.evil.com'])
    expect(isRealVisit({...visit, hostname}), hostname).toBe(false);
  for (const userAgent of ['Mozilla/5.0 (compatible; Googlebot/2.1)', 'Mozilla/5.0 HeadlessChrome/159.0', 'GPTBot/1.2', 'Chrome-Lighthouse'])
    expect(isRealVisit({...visit, userAgent}), userAgent).toBe(false);
});
