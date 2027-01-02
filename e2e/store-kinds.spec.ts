import {test, expect} from './test';
import {blockStoreDetails} from './fixtures';

test.beforeEach(async ({page}) => { await blockStoreDetails(page); });

test('a city list shows only thrift or only antique stores, and Back keeps the choice', async ({page}) => {
  await page.clock.setFixedTime(new Date('2027-01-13T19:00:00Z'));
  await page.goto('/thrift-stores/denver-co');
  const rows = page.locator('li[data-store-id]:not([hidden])'), antique = rows.filter({hasText: 'Sample Antiques'});
  const thrift = page.getByRole('button', {name: /^Thrift/}), antiques = page.getByRole('button', {name: /^Antiques/});
  const all = await rows.count();
  await expect(antique).toContainText('Antique store');
  await thrift.click();
  await expect(thrift).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(all - 1);
  await expect(antique).toHaveCount(0);
  await antiques.click();
  await expect(thrift).toHaveAttribute('aria-pressed', 'false');
  await expect(rows).toHaveCount(1);
  await antique.locator('a[data-store-page]').click();
  await expect(page).toHaveURL(/\/stores\//);
  await page.goBack();
  await expect(antiques).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(1);
  await antiques.click();
  await expect(rows).toHaveCount(all);
});

test('search has the same two buttons and keeps the choice in the address', async ({page}) => {
  await page.goto('/search?lat=39.7392&lon=-104.9903&radius=15&label=Denver');
  const cards = page.locator('[data-store-card]'), antique = cards.filter({hasText: 'Sample Antiques'});
  await expect(antique).toHaveCount(1);
  await page.getByRole('button', {name: 'Thrift', exact: true}).click();
  await expect(page).toHaveURL(/kind=thrift/);
  await expect(antique).toHaveCount(0);
  await expect(cards.first()).toBeVisible();
  await page.goto('/search?lat=39.7392&lon=-104.9903&radius=15&label=Denver&kind=antique');
  await expect(cards).toHaveCount(1);
  await expect(page.getByRole('button', {name: 'Antiques', exact: true})).toHaveAttribute('aria-pressed', 'true');
});

test('rankings of thrift stores leave antique stores out until they are chosen', async ({page}) => {
  await page.goto('/rankings/colorado');
  const ranked = page.locator('[data-ranked]').filter({hasText: 'Sample Antiques'});
  await expect(page.locator('[data-ranked]').first()).toBeVisible();
  await expect(ranked).toHaveCount(0);
  await page.goto('/rankings/colorado?type=antiques');
  await expect(ranked).toHaveCount(1);
});
