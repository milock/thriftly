import {expect, it, vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {VercelAnalytics} from '@/components/vercel-analytics';

type Event = {type: 'pageview' | 'event'; url: string};
const given = vi.hoisted(() => ({beforeSend: undefined as undefined | ((event: Event) => Event | null)}));
vi.mock('@vercel/analytics/next', () => ({Analytics: (props: typeof given) => { given.beforeSend = props.beforeSend; return null; }}));

it('takes the searched place out of the address Vercel gets', () => {
  renderToStaticMarkup(createElement(VercelAnalytics));
  for (const type of ['pageview', 'event'] as const) {
    expect(given.beforeSend!({type, url: 'https://www.thriftly.xyz/search?lat=32.74373&lon=-117.12853&label=Home&utm_source=reddit'}))
      .toEqual({type, url: 'https://www.thriftly.xyz/search?utm_source=reddit'});
  }
});
