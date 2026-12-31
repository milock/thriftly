import {SITE_URL} from '@/lib/seo';

/**
 * What search engines read to print the site's name and logo beside a result. Google takes
 * the name from the home page at the root of the domain only, so this belongs on "/" and on
 * no other page or language.
 */
export function siteSchema() {
  const organization = `${SITE_URL}/#org`;
  return [
    {'@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: `${SITE_URL}/`, name: 'Thriftly', alternateName: 'thriftly.xyz', publisher: {'@id': organization}},
    {'@type': 'Organization', '@id': organization, name: 'Thriftly', url: `${SITE_URL}/`, logo: `${SITE_URL}/logo.png`},
  ];
}
