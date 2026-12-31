import {ChevronDown} from 'lucide-react';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {GA_ID} from '@/lib/google-analytics';
import {CityHeader, CityFooter} from '@/components/city/chrome';

/** Change the date and the "Updated" message together. */
const PAGES = {
  privacy: {sections: GA_ID ? 6 : 5, date: '2026-12-31', updated: 'privacyUpdated', other: 'terms'},
  terms: {sections: 4, date: '2026-11-05', updated: 'updated', other: 'privacy'},
} as const;

const LINKS = [
  ['googleTerms', 'https://maps.google.com/help/terms_maps/'],
  ['googlePrivacy', 'https://policies.google.com/privacy'],
  ['vercelPrivacy', 'https://vercel.com/legal/privacy-policy'],
  ['project', 'https://github.com/milock/thriftly'],
] as const;

const linkClass = 'inline-flex min-h-11 items-center underline underline-offset-4';

export async function LegalPage({locale, kind}: {locale: string; kind: keyof typeof PAGES}) {
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: 'legal'});
  const page = PAGES[kind];
  const sections = Array.from({length: page.sections}, (_, i) => ({id: `section-${i + 1}`, title: t(`${kind}Heading${i}`), text: t(`${kind}${i}`)}));
  const contents = (
    <ul>
      {[...sections, {id: 'links', title: t('links')}].map(section => (
        <li key={section.id}><a href={`#${section.id}`} className="flex min-h-11 items-center py-1.5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline lg:pointer-fine:min-h-9">{section.title}</a></li>
      ))}
    </ul>
  );
  return (
    <div className="flex min-h-dvh flex-col">
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="page-width page-body flex-1">
        <h1 className="type-page">{t(`${kind}Title`)}</h1>
        <p className="mt-3 type-body text-muted-foreground"><time dateTime={page.date}>{t(page.updated)}</time></p>
        <div className="mt-6 grid gap-x-12 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)]">
          {/* The same list twice: closed at the top of a phone, beside the text where there is room. */}
          <details className="group border-y border-border lg:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-md font-medium [&::-webkit-details-marker]:hidden">
              {t('contents')}
              <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform duration-base group-open:rotate-180" />
            </summary>
            <nav aria-label={t('contents')} className="pb-2">{contents}</nav>
          </details>
          <nav aria-label={t('contents')} className="sticky top-24 hidden self-start type-support lg:block">
            <p aria-hidden className="mb-1 font-medium">{t('contents')}</p>
            {contents}
          </nav>
          <div className="max-w-[62ch] space-y-9 text-[1.0625rem] max-lg:mt-8">
            {sections.map(section => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="type-section">{section.title}</h2>
                <p className="mt-2.5 leading-[1.7]">{section.text}</p>
              </section>
            ))}
            <section id="links" className="scroll-mt-24 border-t border-border pt-7">
              <h2 className="type-section">{t('links')}</h2>
              <ul className="mt-1">
                {LINKS.map(([key, href]) => <li key={key}><a href={href} className={linkClass}>{t(key)}</a></li>)}
                <li><Link href={`/${page.other}`} className={linkClass}>{t(`${page.other}Title`)}</Link></li>
              </ul>
            </section>
          </div>
        </div>
      </main>
      <CityFooter />
    </div>
  );
}
