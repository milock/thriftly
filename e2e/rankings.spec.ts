import {test, expect} from './test';

test('rankings open from the header, change order and keep their filters in the address', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 900});
  await page.goto('/how-we-score');
  await page.locator('header').getByRole('link', {name: 'Rankings'}).click();
  await expect(page).toHaveURL(/\/rankings$/);
  await expect(page.getByRole('heading', {level: 1})).toHaveText('Best thrift stores in the US');
  const scores = async () => (await page.locator('[data-ranked] [data-score]').evaluateAll(tiles => tiles.map(tile => Number(tile.getAttribute('data-score')))));
  const best = await scores();
  expect(best.length).toBeGreaterThan(1);
  expect(best).toEqual([...best].sort((a, b) => b - a));

  await page.getByRole('button', {name: 'Lowest'}).click();
  await expect(page).toHaveURL(/order=lowest/);
  await expect(page.getByRole('heading', {level: 1})).toHaveText(/^Lowest-scoring/);
  const worst = await scores();
  expect(worst).toEqual([...worst].sort((a, b) => a - b));

  await page.getByLabel('State', {exact: true}).selectOption('california');
  await expect(page).toHaveURL(/\/rankings\/california\?order=lowest$/);
  await expect(page.getByLabel('City', {exact: true})).toBeVisible();
  await page.getByLabel('Chain or local').selectOption('local');
  await expect(page).toHaveURL(/shop=local/);
  await expect(page.getByRole('link', {name: 'How we score stores'}).first()).toBeVisible();
});

test('a phone keeps the other filters behind one button', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/rankings');
  await expect(page.locator('header').getByRole('link', {name: 'Rankings'})).toBeVisible();
  await expect(page.getByLabel('Rank by')).toBeHidden();
  await page.getByRole('button', {name: 'More filters'}).click();
  await expect(page.getByLabel('Rank by')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('a list has one address in search engines and unknown states are not found', async ({page, request}) => {
  await page.goto('/rankings?order=lowest&shop=goodwill');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/rankings$/);
  expect((await request.get('/rankings/atlantis')).status()).toBe(404);
});
