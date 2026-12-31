import {it,expect,vi,afterEach} from 'vitest';
import * as locate from '@/lib/locate';
import * as outlets from '@/lib/outlets';
import {generateMetadata as outletMetadata} from '@/app/[locale]/goodwill/los-angeles-ca/outlets/page';
afterEach(()=>vi.restoreAllMocks());
import sitemap from '@/app/sitemap';
import {pageMetadata,SITE_URL} from '@/lib/seo';
import {generateMetadata} from '@/app/[locale]/goodwill/[slug]/page';
vi.mock('@/i18n/navigation',()=>({Link:()=>null,useRouter:()=>({}),usePathname:()=>'/'}));
vi.mock('next-intl/server',()=>({setRequestLocale:()=>{},getTranslations:async()=>((key:string)=>key)}));

it('omits an uncovered outlet guide from every sitemap locale and noindexes it',async()=>{
  vi.spyOn(outlets,'losAngelesOutlets').mockReturnValue([]);
  expect(sitemap().some(entry=>entry.url.endsWith('/goodwill/los-angeles-ca/outlets'))).toBe(false);
  expect((await outletMetadata({params:Promise.resolve({locale:'en'})})).robots).toMatchObject({index:false,follow:true});
},30000);

it('excludes empty city pages from the sitemap and dates only pages about stores',()=>{
  const entries=sitemap(); const urls=entries.map(x=>x.url);
  const empty=vi.spyOn(locate,'locateBundledStores').mockReturnValue([]);
  expect(sitemap().some(x=>x.url===SITE_URL+'/goodwill/phoenix-az')).toBe(false);
  empty.mockRestore();
  expect(urls).toContain(SITE_URL+'/goodwill/los-angeles-ca');
  expect(urls).toContain(SITE_URL+'/goodwill/los-angeles-ca/outlets');
  expect(urls).toContain(SITE_URL+'/how-we-score');
  expect(new Set(urls).size).toBe(urls.length);
  // A date is the day the stores behind a page last changed. Pages without stores have none.
  const date=(path:string)=>entries.find(x=>x.url===SITE_URL+path)!.lastModified;
  for(const path of ['/','/search','/privacy','/terms','/how-we-score']) expect(date(path)).toBeUndefined();
  for(const {lastModified} of entries) if(lastModified) expect(lastModified).toMatch(/^2\d{3}-\d{2}-\d{2}$/);
},30000);
it('keeps city-specific identity in canonical, Open Graph and Twitter',()=>{
  const m=pageMetadata('City title','City description','/goodwill/example');
  expect(m.alternates?.canonical).toBe('/goodwill/example');
  expect(m.title).toEqual({absolute: 'City title | Thriftly'});
  // Previews print the site name on their own line.
  expect(m.openGraph).toMatchObject({title:'City title',siteName:'Thriftly'});
  expect(m.twitter?.title).toBe('City title');
  expect(m.twitter?.description).toBe('City description');
});
it('does not apply the layout suffix twice to an already branded title',()=>{
  const m=pageMetadata('Privacy | Thriftly','What we keep','/privacy');
  expect(m.title).toEqual({absolute:'Privacy | Thriftly'});
  expect(m.openGraph?.title).toBe('Privacy');
});
it('gives each page about stores its own share image, and the rest the home page image',()=>{
  const image=(path:string,locale='en')=>(pageMetadata('Title','Description',path,true,locale).openGraph?.images as {url:string}[])[0].url;
  expect(image('/goodwill/new-york-ny','es')).toBe(SITE_URL+'/og/es/goodwill/new-york-ny.png');
  expect(image('/savers','es')).toBe(SITE_URL+'/og/es/savers.png');
  expect(image('/')).toBe(SITE_URL+'/og/en.png');
  expect(image('/privacy','ar')).toBe(SITE_URL+'/og/ar.png');
},30000);
it('noindexes uncovered cities but keeps covered cities indexable',async()=>{
  const empty=vi.spyOn(locate,'locateBundledStores').mockReturnValue([]);
  expect((await generateMetadata({params:Promise.resolve({slug:'phoenix-az',locale:'en'})})).robots).toMatchObject({index:false,follow:true});
  empty.mockRestore();
  expect((await generateMetadata({params:Promise.resolve({slug:'los-angeles-ca',locale:'en'})})).robots).toMatchObject({index:true,follow:true});
});

it('serves a plain-text sitemap with the same URLs as sitemap.xml',async()=>{
  const {GET}=await import('@/app/sitemap.txt/route');
  const response=GET();const text=await response.text();
  expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  const lines=text.trimEnd().split('\n');
  expect(lines).toEqual(sitemap().map(entry=>entry.url));
  expect(lines.every(line=>new URL(line).origin==='https://www.thriftly.xyz')).toBe(true);
  expect(lines).toContain('https://www.thriftly.xyz/how-we-score');
},30000);
