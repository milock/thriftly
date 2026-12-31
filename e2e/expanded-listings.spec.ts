import {expect, test} from './test';
import {gotoClientSearch, blockStoreDetails, storesResponse, photonReverseResponse} from './fixtures';
import {googleMapsBootstrap, mockGoogleMaps} from './google-maps-fixture';
import type {ScoredStore} from '../lib/types';

test.beforeEach(async({page})=>{
 const mixed: {stores: ScoredStore[]} = structuredClone(storesResponse);
 mixed.stores[0].brandId='goodwill';
 mixed.stores[1].brandId='buffalo-exchange';
 mixed.stores[1].name='Buffalo Exchange';
 await page.route('**/api/stores**',r=>r.fulfill({json:mixed}));
 await page.route('**/api/enrich**',r=>r.fulfill({json:{enriched:{}}}));
 await page.route(/photon\.komoot\.io\/reverse/,r=>r.fulfill({json:photonReverseResponse}));
 await page.route(/photon\.komoot\.io\/api/,r=>r.fulfill({json:{features:[]}}));
 await mockGoogleMaps(page);
 await blockStoreDetails(page);
});

test('brand-only deep link survives location resolution and supports multiple brands', async({page,isMobile})=>{
 await page.goto('/search?brands=buffalo-exchange');
 await expect(page.locator('[data-store-card]')).toHaveCount(1);
 await expect(page.locator('[data-store-card]')).toContainText('Buffalo Exchange');
 await expect(page).toHaveURL(/brands=buffalo-exchange/);
 await page.getByRole('button',{name:/^filters/i}).click();
 await page.getByRole('checkbox',{name:'Goodwill',exact:true}).check();
 if(isMobile) await page.getByRole('button',{name:/show .* stores/i}).click();
 await expect(page.locator('[data-store-card]')).toHaveCount(storesResponse.stores.length);
 await expect(page).toHaveURL(/brands=/);
});

test('map SDK failure preserves list details and retries without a page reload', async({page,isMobile})=>{
 const blockSdk = (route: import('@playwright/test').Route) => route.abort('failed');
 await page.route(googleMapsBootstrap, blockSdk);
 await blockStoreDetails(page);
 await gotoClientSearch(page, '/search?lat=32.84&lon=-117.27');
 if(isMobile) await page.getByRole('tab',{name:'Map',exact:true}).click();
 const map = page.locator('[data-google-map]');
 await expect(map).toHaveAttribute('data-state','unavailable');
 await expect(map.getByRole('status').filter({hasText:'No street map right now'})).toBeVisible();
 // Without Google the stores are still on a map, and still open.
 await map.getByRole('button',{name:/Goodwill.*Girard/}).press('Enter');
 await expect(map.getByRole('dialog').getByRole('link',{name:'Directions',exact:true})).toBeVisible();
 await map.getByRole('button',{name:'Close',exact:true}).click();
 const retry = map.getByRole('button',{name:'Try again',exact:true});
 await expect(retry).toBeVisible();
 await page.unroute(googleMapsBootstrap, blockSdk);
 await retry.click();
 await expect(map).toHaveAttribute('data-state','ready');
 if(isMobile) await page.getByRole('tab',{name:'List',exact:true}).click();
 const card = page.locator('[data-store-card]').first();
 await expect(card.locator('[data-store-address]')).not.toBeEmpty();
 await expect(card.getByRole('link',{name:/^Directions/})).toHaveAttribute('href',/^https:\/\/www\.google\.com\/maps\/dir\//);
 await expect(card.locator('a[data-store-page]')).toBeVisible();
});

test('problem reports enter pending review without changing the listing',async({page})=>{
 let submission: Record<string,unknown>|undefined;
 await page.route('**/api/reports',async r=>{submission=r.request().postDataJSON();await r.fulfill({status:201,json:{id:'qa-report-id',status:'pending'}})});
 await gotoClientSearch(page, '/search?lat=32.84&lon=-117.27');
 const card=page.locator('[data-store-card]').first();
 const address=await card.locator('[data-store-address]').textContent();
 await card.locator('[data-store-toggle]').click();
 await card.getByRole('button',{name:/report a problem/i}).click();
 await card.getByRole('combobox').selectOption('donation-only');
 await card.getByRole('button',{name:'Send for review',exact:true}).click();
 await expect(card.locator('[data-report-listing]').getByRole('status')).toContainText(/review/i);
 expect(submission?.reason).toBe('donation-only');
 expect(submission?.requestId).toMatch(/^[a-f0-9-]{36}$/);
 await expect(card.locator('[data-store-address]')).toHaveText(address!);
});

test('city pages separate all stores and Goodwill while retaining a visible source',async({page})=>{
 await page.goto('/thrift-stores/san-diego-ca');
 await expect(page.getByRole('heading',{level:1})).toHaveText('Thrift and resale stores in San Diego, CA');
 const brands=page.getByRole('navigation',{name:'Browse store brands in San Diego'});
 await expect(brands.getByRole('link',{name:/All stores/})).toHaveAttribute('aria-current','page');
 await brands.getByRole('link',{name:/^Goodwill/}).click();
 await expect(page).toHaveURL(/\/goodwill\/san-diego-ca/);
 const row=page.locator('li[data-store-id]').first();
 await expect(row.getByText(/Listing source/)).toBeHidden();
 await row.locator('summary').click();
 await expect(row.getByText(/Listing source/).first()).toBeVisible();
 await expect(row.getByText(/Source retrieved/).first()).toBeVisible();
 await expect(page.getByRole('heading',{level:3}).filter({hasText:'Buffalo Exchange'})).toHaveCount(0);
});
