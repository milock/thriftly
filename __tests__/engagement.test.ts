import {describe, expect, it} from 'vitest';
import {linkEvent, pageKind} from '@/lib/engagement';
import {directionsUrl, mapsPlaceUrl, telUrl} from '@/lib/format';

const origin = 'https://www.thriftly.xyz';
const store = {name: 'Goodwill', location: {lat: 32.7, lon: -117.1}, address: '1 Main St, San Diego, CA'};

describe('engagement events', () => {
  it('recognizes the links Thriftly builds', () => {
    expect(linkEvent(directionsUrl(store), origin)).toBe('Directions');
    expect(linkEvent(mapsPlaceUrl(store), origin)).toBe('Reviews');
    expect(linkEvent(telUrl('+1 619-555-0100'), origin)).toBe('Call');
    expect(linkEvent('/search?lat=1&lon=2&label=San%20Diego', origin)).toBe('Open map');
    expect(linkEvent('/zh-Hans/search', origin)).toBe('Open map');
    expect(linkEvent('/es/stores/ob-thrift', origin)).toBe('Open store');
  });
  it('ignores ordinary navigation and other sites', () => {
    for (const href of ['/goodwill/tampa-fl', '/how-we-score', 'https://github.com/milock/thriftly', 'https://example.com/search', '#main-content'])
      expect(linkEvent(href, origin), href).toBeNull();
  });
  it('describes the page without its location', () => {
    expect(pageKind('/')).toBe('home');
    expect(pageKind('/es')).toBe('home');
    expect(pageKind('/ar/search')).toBe('search');
    expect(pageKind('/goodwill/tampa-fl')).toBe('city');
    expect(pageKind('/vi/thrift-stores/phoenix-az')).toBe('city');
    expect(pageKind('/goodwill/state/texas')).toBe('state');
    expect(pageKind('/stores/goodwill-258-livingston-street-brooklyn-ny')).toBe('store');
    expect(pageKind('/savers')).toBe('other');
  });
});
