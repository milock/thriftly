import {test,expect} from './test';
import {blockStoreDetails} from './fixtures';

test.beforeEach(async ({page}) => { await blockStoreDetails(page); });

test('city metadata is aligned',async({page})=>{
  await page.route('**/api/enrich**',r=>r.fulfill({json:{enriched:{}}}));
  await page.goto('/goodwill/los-angeles-ca');
  await expect(page).toHaveTitle(/^Goodwill near Los Angeles, CA: \d+ stores, (hours|phone) & directions$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://www.thriftly.xyz/goodwill/los-angeles-ca');
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content',/Los Angeles/);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content','https://www.thriftly.xyz/goodwill/los-angeles-ca');
});
test('new outlet guide has sourced addresses and links back to the city',async({page})=>{
  const outlets = [
    {id:'goodwill/49572e5e-32cf-e411-b4ab-0050568924e6',placeId:'ChIJh064HinBwoAR3XKXW8Lopp0',street:'3150 N San Fernando Rd',address:'3150 N San Fernando Rd, Los Angeles, CA',location:{lat:34.1156,lon:-118.24848}},
    {id:'node/12431931814',placeId:'ChIJYz_EsNKQwoAReBTG2PgvGJg',street:'14565 Lanark Street',address:'14565 Lanark Street, Panorama City, CA',location:{lat:34.21843,lon:-118.45147}},
  ];
  await page.goto('/goodwill/los-angeles-ca/outlets');
  await expect(page.getByRole('heading',{level:1})).toHaveText('Goodwill outlets in Los Angeles');
  await expect(page.locator('li[data-store-id]')).toHaveCount(2);
  for(const outlet of outlets){
    const row=page.locator(`li[data-store-id="${outlet.id}"]`);
    await row.scrollIntoViewIfNeeded();
    await expect(row).toContainText(outlet.street);
    await row.locator('summary').click();
    await expect(row.getByText(outlet.address)).toBeVisible();
    await expect(row.getByRole('link',{name:/directions/i})).toHaveAttribute('href',new RegExp(`destination_place_id=${outlet.placeId}`));
  }
  const sources=page.locator('main details').filter({hasText:'checked November 4, 2026'});
  await sources.locator('summary').click();
  await expect(sources.getByText('checked November 4, 2026')).toBeVisible();
  await expect(sources).toContainText('checked November 4, 2026');
  await expect(page.getByRole('link',{name:'Goodwill Southern California’s outlet page'})).toHaveAttribute('href','https://www.goodwillsocal.org/outlet-store/');
  await expect(page.getByRole('link',{name:'Compare Los Angeles Goodwill stores'})).toHaveAttribute('href','/goodwill/los-angeles-ca');
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content',/outlets in Los Angeles/);
});
test('methodology exposes scoring weights and limits',async({page})=>{
  await page.goto('/how-we-score');
  await expect(page.getByRole('heading',{level:1})).toHaveText('How the Thrift score works');
  for(const share of ['30%','20%'])await expect(page.getByText(share,{exact:true})).toBeVisible();
  await expect(page.getByText('10%',{exact:true})).toHaveCount(2);
  await expect(page.getByText('5%',{exact:true})).toHaveCount(6);
  // The worked example: ten parts that add up to one store's score.
  const example=page.locator('[data-score-total]');
  await expect(example.locator('[data-score-part]')).toHaveCount(10);
  const points=await example.locator('[data-score-part]').evaluateAll(parts=>parts.map(part=>Number(part.getAttribute('data-points'))));
  expect(points.reduce((sum,value)=>sum+value,0)).toBe(Number(await example.getAttribute('data-score-total')));
});
test('sitemap has no deploy-time dates and unknown cities are real 404s',async({request})=>{
  const r=await request.get('/sitemap.xml');const xml=await r.text();
  expect(r.status()).toBe(200);
  // Dates come from a list kept with the store data, so a build never adds a new one.
  const today=new Date().toISOString().slice(0,10);
  const dates=[...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(match=>match[1]);
  expect(dates.every(date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=today)).toBe(true);
  const index=await request.get('/sitemap-index.xml');expect(index.status()).toBe(200);
  const files=[...(await index.text()).matchAll(/<loc>https:\/\/www\.thriftly\.xyz([^<]+)<\/loc>/g)].map(match=>match[1]);
  const listed:string[]=[];
  for(const file of files){const part=await request.get(file);expect(part.status(),file).toBe(200);listed.push(...[...(await part.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]));}
  expect(listed.sort()).toEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]).sort());
  expect(xml).toContain('https://www.thriftly.xyz/how-we-score');
  const txt=await request.get('/sitemap.txt');expect(txt.status()).toBe(200);expect(txt.headers()['content-type']).toContain('text/plain');
  expect((await txt.text()).split('\n')).toContain('https://www.thriftly.xyz/how-we-score');
  expect((await request.get('/goodwill/unknown-city-zz')).status()).toBe(404);
  for(const path of ['/unknown-file.txt','/es/stores/no-such-store','/stores/examples','/ar/goodwill/state/no-such-state','/no-such-brand','/savers/no-such-city','/independent-thrift-stores/no-such-city'])
    expect((await request.get(path)).status(),path).toBe(404);
});
test('the home page shows the title written for search results',async({page})=>{
  await page.goto('/');
  await expect(page).toHaveTitle('Thrift stores near you: hours, directions & map | Thriftly');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content','Thrift stores near you: hours, directions & map');
});
test('every kind of page has a share image that loads',async({page,request})=>{
  for(const path of ['/','/ar','/savers','/goodwill/state/florida','/zh-Hans/goodwill/los-angeles-ca']){
    await page.goto(path);
    const src=await page.locator('meta[property="og:image"]').getAttribute('content');
    const image=await request.get(new URL(src!).pathname);
    expect(image.status(),src!).toBe(200);expect(image.headers()['content-type']).toBe('image/png');
  }
  expect((await request.get('/og/en/goodwill/unknown-city-zz.png')).status()).toBe(404);
});
test('unknown addresses offer a store search in the visitor’s language',async({page})=>{
  const warnings:string[]=[];
  page.on('console',message=>{if(message.text().includes('script tag'))warnings.push(message.text());});
  for(const [path,tab,title,search] of [['/a/b/c','Page not found | Thriftly','There is no page at this address.','Search by ZIP code or address'],['/ar/a/b/c','الصفحة غير موجودة | Thriftly','لا توجد صفحة على هذا العنوان.','البحث بالرمز البريدي أو العنوان']]){
    expect((await page.goto(path))!.status()).toBe(404);
    await expect(page.getByRole('heading',{level:1})).toHaveText(title);
    await expect(page.getByRole('combobox',{name:search})).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir',path.startsWith('/ar')?'rtl':'ltr');
    // Once drawn in the browser, the page must not pass for the home page.
    await expect(page).toHaveTitle(tab);
    await expect(page.locator('link[rel="canonical"], link[hreflang]')).toHaveCount(0);
  }
  expect(warnings).toEqual([]);
});
