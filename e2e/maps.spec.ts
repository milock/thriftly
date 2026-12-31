import type {Page} from '@playwright/test';
import {test, expect} from './test';
import {blockStoreDetails} from './fixtures';

/** The street tiles, empty: the pins are ours and need none. */
async function mockTiles(page: Page) {
  await page.context().route('https://tiles.openfreemap.org/**', route => new URL(route.request().url()).pathname === '/planet'
    ? route.fulfill({json: {tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/planet/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14}, headers: {'Access-Control-Allow-Origin': '*'}})
    : route.fulfill({status: 204, headers: {'Access-Control-Allow-Origin': '*'}}));
}
test.beforeEach(async ({page}) => { await blockStoreDetails(page); });

test.describe('street map', () => {
  // The other browsers may have no WebGL without a screen. They get the test below.
  test.skip(({browserName}) => browserName !== 'chromium', 'needs WebGL');

  test('a town of a state opens from the map', async ({page}) => {
    await mockTiles(page);
    await page.goto('/thrift-stores/state/california');
    const map = page.locator('[data-street-map]').first();
    await map.scrollIntoViewIfNeeded();
    await expect(map).toHaveAttribute('data-street-map', 'ready', {timeout: 30_000});
    await map.scrollIntoViewIfNeeded();
    const {width, height} = (await map.boundingBox())!, picked = map.locator('[data-map-picked]');
    for (const [x, y] of [[0.7, 0.85], [0.62, 0.8], [0.55, 0.75], [0.66, 0.72], [0.3, 0.45], [0.25, 0.5]]) {
      await map.click({position: {x: width * x, y: height * y}});
      if (await picked.count()) break;
    }
    await expect(picked.getByRole('link')).toHaveAttribute('href', /^\/thrift-stores\/[a-z-]+-ca$/);
    await expect(picked).toContainText(/\d+ stores?/);
    await picked.getByRole('button').click();
    await expect(picked).toHaveCount(0);
  });

  test('the country on the home page is a quiet picture for people who want no motion', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/');
    await expect(page.locator('[data-country-dots]')).toHaveAttribute('d', /h0/);
    await expect(page.locator('[data-country-city]')).toHaveCount(0);
  });
});

test('without map tiles the list still has every store and no error covers it', async ({page}) => {
  await page.context().route('https://tiles.openfreemap.org/**', route => route.abort());
  await page.goto('/thrift-stores/san-diego-ca');
  await expect(page.locator('li[data-store-id]').first().getByRole('link', {name: /^directions/i})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('a big city offers its map as a picture', async ({page, request}) => {
  await page.goto('/thrift-stores/san-diego-ca');
  const picture = page.getByRole('img', {name: /^Map of the best thrift stores in San Diego/});
  const src = (await picture.getAttribute('src'))!;
  await expect(page.locator(`a[href="${src}"]`)).toContainText('');
  const file = await request.get(src);
  expect(file.headers()['content-type']).toBe('image/png');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp(`${src}$`));
});
