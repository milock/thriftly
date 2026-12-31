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
  await expect(page.getByRole('heading', {level: 1})).toHaveText(/Goodwill\s*Livingston Street/);
  await expect(page.locator('[data-open-status="open"]')).toHaveText('Open until 9 PM');
  await expect(page.getByRole('link', {name: 'Directions', exact: true})).toHaveAttribute('href', /destination_place_id=/);
  await expect(page.locator('[data-store-phone]').first()).toHaveAttribute('href', 'tel:+17189239037');
  await expect(page.getByRole('main')).toContainText('258 Livingston Street, Brooklyn, NY 11201');
  const today = page.locator('[data-hours-chart] tr[aria-current="date"]');
  await expect(today).toContainText('Tue');
  await expect(today).toContainText('9 AM–9 PM');
  await expect(today.locator('[data-now]')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /^index/);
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

test('without Google the page shows no trace of a panel', async ({page}) => {
  const requests = await mockPlaces(page, 'gmp-error');
  await page.goto(path);
  const panel = page.locator('[data-google-panel]');
  await expect(panel).toHaveAttribute('data-google-panel', 'waiting');
  expect((await panel.boundingBox())?.height).toBe(0);
  await panel.scrollIntoViewIfNeeded();
  await page.keyboard.press('Shift');
  await expect(panel).toHaveCount(0);
  expect(requests).toHaveLength(1);
  await expect(page.getByRole('heading', {name: /google/i})).toHaveCount(0);
});

test('the next opening is not promised when it falls on a holiday', async ({page}) => {
  await mockPlaces(page, 'gmp-error');
  await page.clock.setFixedTime(new Date('2026-12-31T03:00:00Z'));
  await page.goto(path);
  await expect(page.locator('h1 ~ [data-open-status="closed"]')).toHaveText('Closed now');
});

test('a store without listed hours has a page that search engines skip', async ({page, request}) => {
  await mockPlaces(page, 'gmp-error');
  const thin = '/stores/goodwill-3214-wilbarger-st-vernon-tx';
  await page.goto(thin);
  await expect(page.getByRole('heading', {level: 1})).toHaveText(/Goodwill\s*Wilbarger St/);
  await expect(page.getByText('Hours not listed', {exact: false}).first()).toBeVisible();
  await expect(page.locator('[data-hours-chart]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /^noindex/);
  expect((await request.get(`${thin}.md`)).headers()['x-robots-tag']).toContain('noindex');
});

test('the neighborhood sentence opens into its figures by keyboard', async ({page}) => {
  await mockPlaces(page, 'gmp-error');
  await page.goto(path);
  const summary = page.getByText('Census figures and Thrift score');
  const rent = page.locator('details dt').first();
  await expect(rent).toBeHidden();
  await summary.press('Enter');
  await expect(rent).toBeVisible();
});

test('nearby chain stores lead with their street and stay readable in very large text', async ({page}) => {
  await mockPlaces(page, 'gmp-error');
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(`/es${path}`);
  const first = page.locator('#nearby li a').first();
  await expect(first).toContainText(/475 Atlantic Avenue\s*Out of the Closet/);
  await page.addStyleTag({content: 'html {font-size: 200% !important}'});
  const name = (await first.getByText('475 Atlantic Avenue').boundingBox())!, distance = (await first.getByText(/^A 0,2/).boundingBox())!;
  expect(distance.y).toBeGreaterThanOrEqual(name.y + name.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('only store pages may reach Google’s place service, in every language', async ({request}) => {
  const policy = async (url: string) => (await request.get(url)).headers()['content-security-policy'];
  for (const url of [path, `/es${path}`, `/zh-Hans${path}`]) {
    expect(await policy(url)).toContain('https://places.googleapis.com');
    expect(await policy(url)).toContain("frame-ancestors 'none'");
  }
  expect(await policy('/goodwill/new-york-ny')).not.toContain('https://places.googleapis.com');
  expect((await request.get('/stores/no-such-store')).status()).toBe(404);
});

test('a city page leads to the store page with a full page load', async ({page}) => {
  await mockPlaces(page, 'gmp-load');
  await page.goto('/goodwill/new-york-ny');
  const response = page.waitForResponse(reply => new URL(reply.url()).pathname === path && reply.request().isNavigationRequest());
  await page.locator(`a[data-store-page][href="${path}"]`).click();
  expect((await response).headers()['content-security-policy']).toContain('https://places.googleapis.com');
  await expect(page.getByRole('heading', {level: 1})).toHaveText(/Goodwill\s*Livingston Street/);
});

test('store pages speak the visitor’s language', async ({page}) => {
  await mockPlaces(page, 'gmp-error');
  await page.clock.setFixedTime(new Date('2026-12-29T15:00:00Z'));
  await page.goto(`/es${path}`);
  await expect(page.locator('[data-open-status="open"]')).toHaveText('Abierto hasta las 21:00');
  await expect(page.getByRole('heading', {name: 'Sobre esta tienda'})).toBeVisible();
  await page.goto(`/ar${path}`);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', {name: 'الحي'})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
