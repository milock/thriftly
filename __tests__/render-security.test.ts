import {expect, it} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {JsonLd} from '@/components/json-ld';
import {loadStateCentroids} from '@/lib/gazetteer';

it('JSON-LD cannot escape its script element', () => {
  const html = renderToStaticMarkup(createElement(JsonLd, {data:{name:'</script><script>alert(1)</script>'}}));
  expect(html.match(/<script/g)).toHaveLength(1);
  expect(html).not.toContain('<script>alert(1)');
  expect(html).toContain('\\u003c');
});
it('rejects path traversal from geocoder state metadata', () => {
  expect(loadStateCentroids('../../package')).toEqual([]);
});
