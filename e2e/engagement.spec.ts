import {test, expect} from './test';
import {blockStoreDetails} from './fixtures';

test('directions taps are counted without the address or place', async ({page, context}) => {
  await blockStoreDetails(page);
  await context.route('https://www.google.com/**', route => route.fulfill({contentType: 'text/html', body: 'maps'}));
  await page.addInitScript(() => {
    const sent: unknown[][] = [];
    Object.assign(window, {sentEvents: sent, va: (...args: unknown[]) => { sent.push(args); }});
  });
  await page.goto('/goodwill/san-diego-ca');

  const events = () => page.evaluate(() => (window as unknown as {sentEvents: [string, {name?: string; data?: unknown}][]}).sentEvents.filter(([type]) => type === 'event'));
  await expect(async () => {
    await page.getByRole('link', {name: 'Directions', exact: true}).first().click();
    expect((await events()).length).toBeGreaterThan(0);
  }).toPass();
  const [, payload] = (await events())[0];
  expect(payload.name).toBe('Directions');
  expect(payload.data).toEqual({page: 'city'});
});
