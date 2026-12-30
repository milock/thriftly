import {test, expect} from './test';
import type {Page} from '@playwright/test';
import {googleMapsBootstrap} from './google-maps-fixture';

const path = '/stores/goodwill-258-livingston-street-brooklyn-ny';

/** The SDK contract the panel relies on: a places library and elements that report their load. */
async function mockPlaces(page: Page, outcome: 'gmp-load' | 'gmp-error') {
  const requests: string[] = [];
  await page.route(googleMapsBootstrap, route => {
    requests.push(route.request().url());
    return route.fulfill({contentType: 'application/javascript', body: `(() => {
      const maps = window.google.maps;
      maps.importLibrary = async library => {
        if (library !== "places") throw new Error("Unexpected Google SDK library: " + library);
        if (!customElements.get("gmp-place-details")) customElements.define("gmp-place-details", class extends HTMLElement {
          connectedCallback() { setTimeout(() => this.dispatchEvent(new Event("${outcome}")), 0); }
        });
        return {};
      };
      maps.__ib__();
    })();`});
  });
  return requests;
}

test('a store page answers open, where and how to get there', async ({page}) => {
  await mockPlaces(page, 'gmp-load');
  await page.clock.setFixedTime(new Date('2026-12-29T15:00:00Z'));
  await page.goto(path);
  await expect(page.getByRole('heading', {level: 1})).toHaveText(/Goodwill\s*258 Livingston Street/);
  await expect(page.locator('[data-open-status="open"]')).toHaveText('Open until 9 PM');
  await expect(page.getByRole('link', {name: 'Directions', exact: true})).toHaveAttribute('href', /destination_place_id=/);
  await expect(page.locator('[data-store-phone]').first()).toHaveAttribute('href', 'tel:+17189239037');
  const today = page.locator('[data-hours-chart] tr[aria-current="date"]');
  await expect(today).toContainText('Tue');
  await expect(today).toContainText('9 AM–9 PM');
  await expect(today.locator('[data-now]')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('Google is contacted only after the visitor does something', async ({page}) => {
  const requests = await mockPlaces(page, 'gmp-load');
  await page.goto(path);
  const panel = page.locator('[data-google-panel]');
  await expect(panel).toHaveAttribute('data-google-panel', 'waiting');
  await page.waitForTimeout(500);
  expect(requests).toEqual([]);
  await panel.scrollIntoViewIfNeeded();
  await page.keyboard.press('Shift');
  await expect(panel).toHaveAttribute('data-google-panel', 'ready');
  expect(requests).toHaveLength(1);
  await expect(panel.locator('gmp-place-details-place-request')).toHaveAttribute('place', 'ChIJL55pv0xawokRGHcZERAgvGU');
  await expect(panel.locator('gmp-place-attribution')).toHaveCount(1);
});

test('without Google the page still links to its photos and reviews', async ({page}) => {
  await mockPlaces(page, 'gmp-error');
  await page.goto(path);
  const panel = page.locator('[data-google-panel]');
  await panel.scrollIntoViewIfNeeded();
  await page.keyboard.press('Shift');
  await expect(panel).toHaveAttribute('data-google-panel', 'unavailable');
  await expect(panel.getByRole('link', {name: /see them on google maps/i})).toHaveAttribute('href', /query_place_id=/);
});

test('only store pages may reach Google’s place service, and only in English for now', async ({request}) => {
  const policy = async (url: string) => (await request.get(url)).headers()['content-security-policy'];
  expect(await policy(path)).toContain('https://places.googleapis.com');
  expect(await policy(path)).toContain("frame-ancestors 'none'");
  expect(await policy('/goodwill/new-york-ny')).not.toContain('https://places.googleapis.com');
  expect((await request.get(`/es${path}`)).status()).toBe(404);
});
