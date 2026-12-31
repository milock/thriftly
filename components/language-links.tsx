"use client";

import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { localeNames, locales, localizedPath } from "@/i18n/routing";

/** This page in every language, as plain links. They work without JavaScript and in any script. */
export function LanguageLinks() {
  const current = useLocale();
  const pathname = usePathname();
  return locales.map(locale => (
    <a
      key={locale}
      href={localizedPath(pathname, locale)}
      hrefLang={locale}
      lang={locale}
      aria-current={locale === current || undefined}
      className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline aria-current:font-medium aria-current:text-foreground"
    >
      <bdi>{localeNames[locale]}</bdi>
    </a>
  ));
}
