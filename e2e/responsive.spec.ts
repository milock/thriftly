import {test, expect} from './test';
import {gotoClientSearch, blockStoreDetails, storesResponse, photonReverseResponse} from './fixtures';
import {mockGoogleMaps} from './google-maps-fixture';
import {computeVisitScore} from '../lib/visit-score';

test.beforeEach(async ({page}) => {
  await page.route('**/api/stores**', r => r.fulfill({json: storesResponse}));
  await page.route('**/api/enrich**', r => r.fulfill({json: {enriched: {}}}));
  await page.route(/photon\.komoot\.io\/reverse/, r => r.fulfill({json: photonReverseResponse}));
  await mockGoogleMaps(page);
  await blockStoreDetails(page);
});

test('320px navigation stays on one row in English, Vietnamese and Arabic', async ({page}) => {
  await page.setViewportSize({width: 320, height: 740});
  for (const prefix of ['', '/vi', '/ar']) {
    await page.goto(`${prefix}/goodwill`);
    await page.evaluate(() => document.fonts.ready);
    const header = await page.locator('header').boundingBox();
    expect(header!.height).toBeLessThan(70);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const language = page.locator('header [data-language-picker]');
    await expect(language).toBeEnabled();
    const box = await language.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});

test('phone filters have a reachable completion action and return focus', async ({page}) => {
  await page.setViewportSize({width: 320, height: 640});
  await gotoClientSearch(page, '/search?lat=32.84&lon=-117.27');
  await expect(page.locator('[data-store-card]').first()).toBeVisible();
  const filters = page.getByRole('button', {name: /^Filters/});
  await filters.click();
  const slider = page.getByRole('slider', {name: 'Minimum Visit score'});
  await slider.focus(); await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/minScore=1/);
  const done = page.getByRole('button', {name: 'Show 3 stores', exact: true});
  await expect.poll(async () => {
    const box = await done.boundingBox();
    return box ? box.y + box.height : Infinity;
  }).toBeLessThanOrEqual(640);
  expect((await done.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const close = page.getByRole('button', {name: 'Close', exact: true});
  expect(Math.round((await close.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
  await done.click();
  await expect(page.locator('[data-slot="sheet-content"]')).not.toBeVisible();
  await expect(filters).toBeFocused();
});

test('landscape gives the map most of the screen and keeps view controls visible', async ({page}) => {
  await page.setViewportSize({width: 667, height: 375});
  await gotoClientSearch(page, '/search?lat=32.84&lon=-117.27');
  await page.getByRole('tab', {name: 'Map', exact: true}).click();
  const map = page.locator('[data-google-map][data-state=ready]');
  await expect(map).toBeVisible();
  expect((await map.boundingBox())!.height).toBeGreaterThan(200);
  const toolbar = await page.locator('[data-mobile-toolbar]').boundingBox();
  expect(toolbar!.y + toolbar!.height).toBeLessThanOrEqual(376);
  await expect(page.getByRole('button', {name: /^Filters/})).toBeVisible();
});

test('map search control cannot intercept the scoring popover', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoClientSearch(page, '/search?lat=32.84&lon=-117.27');
  await expect(page.locator('[data-store-card]').first()).toBeVisible();
  await page.getByRole('tab', {name: 'Map', exact: true}).click();
  const map = page.locator('[data-google-map][data-state=ready]');
  await expect(map).toBeVisible();
  // The fixture moves the SDK camera from a browser keyboard event.
  const searchArea = page.getByRole('button', {name: 'Search this area'});
  await expect.poll(async () => {
    await map.locator('[data-fixture-map-interaction]').press('ArrowRight');
    return searchArea.isVisible();
  }, {intervals: [500, 500, 1000]}).toBe(true);
  await page.getByRole('button', {name: 'How scoring works', exact: true}).click();
  const popover = page.locator('[data-slot="popover-content"]');
  await expect(popover).toBeVisible();
  const topHitIsPopover = await page.evaluate(() => {
    const a = document.querySelector('[data-slot="popover-content"]')!.getBoundingClientRect();
    const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent?.includes('Search this area'))!.getBoundingClientRect();
    const left = Math.max(a.left,b.left), right = Math.min(a.right,b.right);
    const top = Math.max(a.top,b.top), bottom = Math.min(a.bottom,b.bottom);
    return right > left && bottom > top && !!document.elementFromPoint((left+right)/2,(top+bottom)/2)?.closest('[data-slot="popover-content"]');
  });
  expect(topHitIsPopover).toBe(true);
});

test('narrow cards keep an address on one readable line', async ({page}) => {
  await page.setViewportSize({width: 320, height: 740});
  await gotoClientSearch(page, '/ar/search?lat=32.84&lon=-117.27');
  const card = page.locator('[data-store-card]').first();
  await expect(card).toBeVisible();
  const address = card.locator('[data-store-address]');
  await expect(address).toHaveText('7631 Girard Avenue');
  expect((await address.boundingBox())!.height).toBeLessThan(30);
  await card.locator('[data-store-toggle]').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

const scoreLayouts = [
  { locale: 'English', prefix: '', direction: 'ltr', colorScheme: 'light', map: 'Map',
    score: /Show score details/i, neighborhood: 'Neighborhood signal', method: 'How we score stores' },
  { locale: 'Arabic dark mode', prefix: '/ar', direction: 'rtl', colorScheme: 'dark', map: 'خريطة',
    score: /عرض التفاصيل/, neighborhood: 'مؤشر الحي', method: 'كيف نقيّم المتاجر' },
] as const;

for (const layout of scoreLayouts) {
  test(`phone map score stays within the viewport and reaches its methodology in ${layout.locale}`, async ({page}) => {
    // A compact phone leaves the least room for the breakdown.
    const width = 390;
    const height = 667;
    await page.setViewportSize({width, height});
    await page.emulateMedia({colorScheme: layout.colorScheme});
    // Published stores carry a Visit score breakdown, which adds its component table.
    const scored = structuredClone(storesResponse);
    for (const store of scored.stores) Object.assign(store.score, {visit: computeVisitScore({neighborhood: store.score.total, googleRatings: null, walkability: 12})});
    await page.route('**/api/stores**', r => r.fulfill({json: scored}));
    await gotoClientSearch(page, `${layout.prefix}/search?lat=32.84&lon=-117.27&radius=8`);
    await expect(page.locator('html')).toHaveAttribute('dir', layout.direction);
    if (layout.colorScheme === 'dark') await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.locator('[data-store-card]', {hasText: 'Girard Avenue'})
      .locator('a[data-store-page]')).toBeVisible();

    await page.getByRole('tab', {name: layout.map, exact: true}).click();
    const map = page.locator('[data-google-map][data-state=ready]');
    await map.getByRole('button', {name: /Goodwill.*Girard Avenue/i}).click();
    await map.getByRole('dialog').getByRole('button', {name: layout.score}).click();
    const breakdown = page.locator('[data-slot="popover-content"][data-open]').filter({
      has: page.locator('[data-score-total]'),
    });
    await expect(breakdown).toBeVisible();

    const fits = async () => {
      const box = await breakdown.boundingBox();
      return !!box && box.x >= -1 && box.y >= -1
        && box.x + box.width <= width + 1 && box.y + box.height <= height + 1;
    };
    await expect.poll(fits).toBe(true);
    // Everything is there at once: nothing inside a breakdown has to be opened.
    await expect(breakdown.locator('details')).toHaveCount(0);
    await expect(breakdown.locator('[data-score-component=neighborhood]')).toContainText(layout.neighborhood);
    const method = breakdown.getByRole('link', {name: layout.method});
    await method.scrollIntoViewIfNeeded();
    await expect(method).toBeInViewport();
    await expect.poll(fits).toBe(true);
  });
}
