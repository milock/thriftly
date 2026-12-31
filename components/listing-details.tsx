"use client";

import { ListChecks } from "lucide-react";
import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Store } from "@/lib/types";
import { evidenceForStore } from "@/lib/store-evidence";
import { hasOnlineVerification } from "@/lib/independent-stores";
import { formatSourceDate, safeWebsiteUrl } from "@/lib/format";
import { InfoDisclosure } from "@/components/info-disclosure";
import { ReportListing } from "@/components/report-listing";
import { StoreReviewsLink } from "@/components/store-reviews-link";
import evidenceTranslations from "@/data/store-evidence-translations.json";

const translatedEvidence: Record<string, Record<string, {value?: string; caveat?: string}>> = evidenceTranslations;

const sourceNames: Record<string, string> = {
  "alltheplaces-goodwill": "All the Places · Goodwill locator",
  "alltheplaces-savers": "All the Places · Savers locator",
  "alltheplaces-buffalo-exchange": "All the Places · Buffalo Exchange locator",
  "official-salvation-army-locator": "Salvation Army locator",
  "official-out-of-the-closet-locator": "Out of the Closet locator",
};

const date = (value: string | undefined, locale: string, timezone?: string) => formatSourceDate(value, locale, timezone);
const LINK = "underline underline-offset-2 hover:text-foreground";

/** Where a listing comes from, when it was read, and how far it was checked. */
export function ListingSource({store}: {store: Store}) {
  const t = useTranslations("listing");
  const u = useTranslations("ui");
  const locale = useLocale();
  const source = store.provenance;
  const sourceUrl = safeWebsiteUrl(source?.sourceUrl);
  const day = (value?: string) => date(value, locale, store.timezone) ?? t("unknown");
  return <>
    {store.facilityType && store.facilityType !== "unknown" && <p>{u(store.facilityType)}</p>}
    {store.operatorType === "independent" && <p>{t("independent")}</p>}
    <p>{t("source")}: {sourceUrl ? <a className={LINK} href={sourceUrl} target="_blank" rel="noopener noreferrer">{source?.source === "official-independent-website" ? t("operatorWebsite") : sourceNames[source!.source] ?? source!.source}</a> : source?.source ?? t("unknown")}</p>
    <p>{t("retrieved")}: <time dateTime={source?.fetchedAt}>{day(source?.fetchedAt)}</time></p>
    {source?.sourceUpdatedAt && <p>{t("sourceDate")}: <time dateTime={source.sourceUpdatedAt}>{day(source.sourceUpdatedAt)}</time></p>}
    {store.openingHours && <p>{store.hoursSource === "openstreetmap" ? <>{t("hoursFromOsm")} <a className={LINK} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a></> : t("hoursFromOperator")}</p>}
    {hasOnlineVerification(store) ? <><p className="font-medium text-foreground">{t("verifiedOnline", {date: day(store.verification!.checkedAt)})}</p><p>{t("verificationMethod")}</p></> : <p>{t("sourceOnly")}</p>}
  </>;
}

/** What a store says it carries and offers. Each line keeps its own warning and source. */
export function ListingEvidence({store}: {store: Store}) {
  const t = useTranslations("listing");
  const locale = useLocale();
  const evidence = evidenceForStore(store);
  const departments = evidence.filter(e => e.category === "department");
  const practical = evidence.filter(e => e.category === "practical");
  const sources = [...new Map(evidence.map(e => [e.source.url, e])).values()];
  // Most departments carry the same warning, so it is said once.
  const caveats = [...new Set(departments.map(e => translatedEvidence[locale]?.[e.id]?.caveat ?? e.caveat).filter(Boolean))];
  return <div className="space-y-1.5" data-evidence>
    {departments.length > 0 && <p className="text-[0.9375rem]">{new Intl.ListFormat(locale, {type: "conjunction"}).format(departments.map(e => t(e.field)))}</p>}
    {departments.length > 0 && <p className="text-muted-foreground">{t("departmentNote")} {caveats.join(" ")}</p>}
    {practical.map(e => {
      const translated = translatedEvidence[locale]?.[e.id];
      const value = typeof e.value === "number" ? new Intl.NumberFormat(locale, {numberingSystem: locale === "ar" ? "arab" : "latn"}).format(e.value) : translated?.value ?? String(e.value);
      return <div key={e.id}><p>{t(e.field)}: <bdi>{e.category === "practical" && (e.comparison === "greater_than" ? "> " : e.comparison === "approximately" ? "≈ " : "")}{value}{e.category === "practical" && e.unit === "sq_ft" ? " ft²" : ""}</bdi></p>{e.caveat && <p className="text-muted-foreground">{translated?.caveat ?? e.caveat}</p>}</div>;
    })}
    {sources.map(e => <p key={e.source.url} className="text-muted-foreground"><a href={safeWebsiteUrl(e.source.url) ?? undefined} target="_blank" rel="noopener noreferrer" className={LINK}>{e.source.name}</a> · {t("official")} · {t("checked")}: {date(e.observedAt, locale, store.timezone) ?? t("unknown")}</p>)}
  </div>;
}

/** Evidence is source-attributed. An import date never becomes a verified badge. */
export function ListingDetails({store, actions}: {store: Store; actions?: ReactNode}) {
  const t = useTranslations("listing");
  return <div className="text-xs leading-relaxed text-muted-foreground">
    <div className="flex flex-wrap items-center gap-x-1">
      {actions}
      <InfoDisclosure label={t("listingInfo")}>
        <ListingSource store={store} />
      </InfoDisclosure>
      {evidenceForStore(store).length > 0 && <InfoDisclosure label={t("details")} icon={<ListChecks className="size-4" aria-hidden />}>
        <ListingEvidence store={store} />
      </InfoDisclosure>}
      <ReportListing storeId={store.id} storeName={store.name} />
    </div>
    <StoreReviewsLink store={store} />
  </div>;
}
