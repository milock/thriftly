import {test, expect} from './test';

const path = '/stores/goodwill-258-livingston-street-brooklyn-ny';

test('a store page answers open, where and how to get there', async ({page}) => {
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

test('the next opening is not promised when it falls on a holiday', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-31T03:00:00Z'));
  await page.goto(path);
  await expect(page.locator('h1 ~ [data-open-status="closed"]')).toHaveText('Closed now');
});

test('a store without listed hours says so', async ({page}) => {
  const thin = '/stores/goodwill-3214-wilbarger-st-vernon-tx';
  await page.goto(thin);
  await expect(page.getByRole('heading', {level: 1})).toHaveText(/Goodwill\s*Wilbarger St/);
  await expect(page.getByText('Hours not listed', {exact: false}).first()).toBeVisible();
  await expect(page.locator('[data-hours-chart]')).toHaveCount(0);
});

test('nearby chain stores lead with their street and stay readable in very large text', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(`/es${path}`);
  const first = page.locator('#nearby li a').first();
  await expect(first).toContainText(/475 Atlantic Avenue\s*Out of the Closet/);
  await page.addStyleTag({content: 'html {font-size: 200% !important}'});
  const name = (await first.getByText('475 Atlantic Avenue').boundingBox())!, distance = (await first.getByText(/^A 0,2/).boundingBox())!;
  expect(distance.y).toBeGreaterThanOrEqual(name.y + name.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('a city page leads to the store page ', async ({page}) => {
  await page.goto('/goodwill/new-york-ny');
  await page.locator(`a[data-store-page][href="${path}"]`).click();
  await expect(page.getByRole('heading', {level: 1})).toHaveText(/Goodwill\s*Livingston Street/);
});

test('store pages speak the visitor’s language', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-12-29T15:00:00Z'));
  await page.goto(`/es${path}`);
  await expect(page.locator('[data-open-status="open"]')).toHaveText('Abierto hasta las 21:00');
  await expect(page.getByRole('heading', {name: 'Reseñas', exact: true})).toBeVisible();
  await page.goto(`/ar${path}`);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', {name: 'المراجعات', exact: true})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('a store page shows its score in nine parts, its stars and what shoppers mention', async ({page}) => {
  await page.goto(path);
  await expect(page.locator('[data-score]').first()).toHaveAttribute('data-score', /^\d+$/);
  await expect(page.locator('main [data-score-part]')).toHaveCount(9);
  await expect(page.getByRole('heading', {name: 'Reviews', exact: true})).toBeVisible();
  await page.getByRole('link', {name: /reviews\)/}).first().click();
  await expect(page.getByRole('heading', {name: 'Reviews', exact: true})).toBeInViewport();
});

test('no store page asks Google for anything', async ({page, request}) => {
  const asked: string[] = [];
  page.on('request', sent => { if (/google(apis)?\.com/.test(new URL(sent.url()).hostname)) asked.push(sent.url()); });
  await page.goto(path, {waitUntil: 'networkidle'});
  expect(asked).toEqual([]);
  expect((await request.get('/stores/no-such-store')).status()).toBe(404);
});

test('a store that is on Yelp shows one rating and links to both sites', async ({page}) => {
  await page.goto('/stores/ob-thrift-store-vintage-clothing-4927-newport-ave-san-diego-ca');
  const ratings = page.locator('#ratings');
  await expect(ratings).toContainText('out of 5, from 235 reviews');
  const links = ratings.locator('[data-store-reviews]');
  await expect(links).toHaveText(['Google 4.6 (180)', 'Yelp 4.1 (55)']);
  await expect(links.nth(1)).toHaveAttribute('href', /^https:\/\/www\.yelp\.com\/search\?find_desc=OB\+Thrift/);
});

test('a store page in another language has its own address, words and status', async ({page, request}) => {
  const response = await page.goto(`/es${path}`);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(new RegExp(`/es${path}$`));
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://www.thriftly.xyz/es${path}`);
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  expect((await request.get('/es/stores/no-such-store')).status()).toBe(404);
});
