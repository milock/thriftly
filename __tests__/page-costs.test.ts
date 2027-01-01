import {NextRequest, NextResponse} from 'next/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import nextConfig from '@/next.config';
import {locales} from '@/i18n/routing';
import {prerendered} from '@/lib/prerender';
import proxy from '@/proxy';

// Vitest cannot load next-intl's own middleware. What it does with other addresses is not tested here.
vi.mock('next-intl/middleware', () => ({default: () => () => NextResponse.next()}));

const ORIGIN = 'https://www.thriftly.xyz';
const rewritten = (path: string) => proxy(new NextRequest(ORIGIN + path)).headers.get('x-middleware-rewrite')?.replace(ORIGIN, '');

describe('pages that would fill paid storage', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('sends store pages in other languages to the route that stores nothing, and keeps the English ones', () => {
    for (const locale of locales.filter(locale => locale !== 'en')) expect(rewritten(`/${locale}/stores/goodwill-1-main-st`)).toBe(`/${locale}/translated/stores/goodwill-1-main-st`);
    expect(rewritten('/stores/goodwill-1-main-st')).toBeUndefined();
    expect(rewritten('/es/thrift-stores/denver-co')).toBeUndefined();
  });
  it('keeps them in the CDN cache', async () => {
    const rule = (await nextConfig.headers!()).find(({headers}) => headers.some(({key}) => key === 'Vercel-CDN-Cache-Control'))!;
    for (const locale of locales) expect(rule.source.includes(`${locale}|`) || rule.source.includes(`|${locale})`)).toBe(locale !== 'en');
  });
  it('makes a few pages in a preview and all of them in a release', () => {
    const pages = Array.from({length: 300}, (_, i) => i);
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(prerendered(pages)).toHaveLength(5);
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(prerendered(pages)).toHaveLength(300);
  });
});
