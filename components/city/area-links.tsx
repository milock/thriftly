import {useTranslations} from 'next-intl';
import {CountLinks, Section} from '@/components/directory/parts';
import type {Area} from '@/lib/areas';

/** The neighborhoods of a city that have a page of their own. On such a page, the other ones. */
export function AreaLinks({areas, city, limit = 12}: {areas: readonly Area[]; city: string; limit?: number}) {
  const t = useTranslations('directory');
  if (!areas.length) return null;
  const links = areas.map(area => ({href: `/thrift-stores/${area.slug}`, name: area.name, count: area.stores.length}));
  return (
    <Section title={t('areasTitle', {place: city})}>
      <CountLinks links={links.slice(0, limit)}/>
      {links.length > limit && <details className="group/more"><summary className="type-support inline-flex min-h-11 cursor-pointer items-center font-medium underline decoration-border underline-offset-4 hover:decoration-current group-open/more:hidden">{t('areasMore', {count: links.length - limit})}</summary><CountLinks links={links.slice(limit)}/></details>}
    </Section>
  );
}
