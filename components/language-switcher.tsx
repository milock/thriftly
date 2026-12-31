"use client";

import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";
import { usePathname } from "@/i18n/navigation";
import { isLocale, locales, localeNames, localizedPath, type Locale } from "@/i18n/routing";
import { useSyncExternalStore } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DirectionProvider } from "@base-ui/react/direction-provider";

const subscribe = () => () => {};

/** Enough to recognize your language by on a phone, where the full name has no room. */
const SHORT: Record<Locale, string> = {en: "EN", es: "ES", "zh-Hans": "简", "zh-Hant": "繁", tl: "FIL", vi: "VI", ar: "ع"};

const languages = locales.map(value => ({value, label: localeNames[value]}));

export function LanguageSwitcher() {
  const t = useTranslations("ui");
  const locale = useLocale();
  const pathname = usePathname();
  // Keep the first server/client render identical and wait for navigation handlers.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <DirectionProvider direction={locale === "ar" ? "rtl" : "ltr"}>
    <Select
      value={locale}
      items={languages}
      disabled={!hydrated}
      modal={false}
      onValueChange={(value) => {
          if (!value || !isLocale(value) || value === locale) return;
          // A document navigation keeps pending map history updates from canceling
          // the locale transition and applies the new document direction atomically.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- Locale changes replace the document language/direction and must survive map history updates.
          window.location.assign(`${localizedPath(pathname, value)}${window.location.search}${window.location.hash}`);
      }}
    >
      <SelectTrigger
        data-language-picker
        title={t("language")}
        aria-label={t("language")}
        className="h-11 shrink-0 gap-1.5 disabled:opacity-100 border-transparent bg-transparent px-2.5 text-sm font-medium sm:max-w-44 sm:px-3 [&>svg:last-child]:hidden sm:[&>svg:last-child]:block"
      >
        <Languages className="size-4 text-muted-foreground" aria-hidden />
        <span aria-hidden className="sm:hidden">{SHORT[locale as Locale]}</span>
        <span className="sr-only min-w-0 sm:not-sr-only sm:block"><SelectValue /></span>
      </SelectTrigger>
      <SelectContent
        align="end"
        sideOffset={8}
        alignItemWithTrigger={false}
        aria-label={t("language")}
        className="w-56 max-w-[calc(100vw-2rem)] overflow-hidden p-1.5"
        listClassName="max-h-[calc(var(--available-height)-0.75rem)] scroll-py-6 overflow-y-auto overscroll-contain"
      >
        {languages.map(({value, label}) => <SelectItem
          key={value}
          value={value}
          label={label}
          className="cursor-pointer data-highlighted:bg-accent data-selected:font-medium"
        >
          <bdi lang={value} dir={value === "ar" ? "rtl" : "ltr"}>{label}</bdi>
        </SelectItem>)}
      </SelectContent>
    </Select>
    </DirectionProvider>
  );
}
