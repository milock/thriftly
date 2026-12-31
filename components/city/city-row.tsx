"use client";

import { ChevronDown, Navigation, Phone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Children, memo, type ReactNode } from "react";
import { DayBar } from "@/components/day-bar";
import { ReportListing } from "@/components/report-listing";
import { LocalMark } from "@/components/store-page/local-mark";
import { StorePhoto } from "@/components/store-page/store-photo";
import { buttonVariants } from "@/components/ui/button";
import { directionsUrl, formatCount, formatCurrency, formatDistance, formatPercent, formatPhone, prettyDomain, telUrl } from "@/lib/format";
import { parseHours, summarizeWeek } from "@/lib/hours";
import { scoreColor } from "@/lib/score-color";
import { cn } from "@/lib/utils";
import type { CityRow } from "./rows";

const textLink = "underline decoration-border underline-offset-4 hover:decoration-current";

/**
 * One store in a city list. Closed it holds what the decision needs: which store, whether it
 * is open, how far, and Directions. Everything else sits behind one control and stays in the
 * page for search engines and find-in-page.
 */
export const CityStoreRow = memo(function CityStoreRow({ row, fromYou, city, hidden, hideName, alone, onToggle }: { row: CityRow; fromYou: boolean; city: string; hidden: boolean; hideName: boolean; alone: boolean; onToggle: () => void }) {
  const t = useTranslations("pages");
  const ui = useTranslations("ui");
  const locale = useLocale();
  const { street, name, streetLeads, place, phone } = row;
  const lead = streetLeads ? street! : name;
  const title = <>
    <bdi className={row.page ? "underline decoration-border underline-offset-4 group-hover/link:decoration-current" : undefined}>{lead}</bdi>
    {streetLeads && (hideName ? <span className="sr-only">, {name}</span> : <> <bdi className="font-normal whitespace-nowrap text-muted-foreground">{name}</bdi></>)}
  </>;
  // Only another town is news on a page about this one. The full address is in the details.
  const address = [streetLeads ? undefined : street, place === city ? undefined : place].filter(Boolean).join(", ");
  return (
    <li id={`store-${row.number}`} data-store-id={row.id} hidden={hidden} className={cn(
      "group/row grid scroll-mt-20 grid-cols-[1.625rem_minmax(0,1fr)_auto] gap-x-3 border-b border-border pt-4 pb-1.5 sm:pb-3.5 [&[hidden]]:hidden",
      "target:bg-secondary target:shadow-[-0.75rem_0_0_var(--secondary),0.75rem_0_0_var(--secondary)]")}>
      <span aria-hidden className="flex size-[1.625rem] items-center justify-center rounded-full border border-foreground/50 text-[0.8125rem] leading-none font-semibold tabular-nums transition-colors group-target/row:border-foreground group-target/row:bg-foreground group-target/row:text-background group-data-active/row:border-foreground group-data-active/row:bg-foreground group-data-active/row:text-background">{formatCount(row.number, locale)}</span>
      <div className={cn("min-w-0", row.photo && "sm:flex sm:gap-4")}>
        {row.photo && <StorePhoto src={row.photo} alt="" street={street} widths={[320, 640]} sizes="(min-width: 40rem) 9rem, 100vw" className="mb-3 max-sm:aspect-[2/1] sm:mb-0 sm:w-36 sm:shrink-0" />}
        <div className="min-w-0">
          <h3 className="type-row break-words">{row.page ? <a data-store-page href={row.page} className="group/link">{title}</a> : title}</h3>
          <Facts className="type-support text-muted-foreground">
            {row.outlet && ui("outlet")}
            {address ? <bdi dir="ltr">{address}</bdi> : null}
            {t(fromYou ? "fromYou" : "fromCenter", { distance: formatDistance(row.miles, locale) })}
          </Facts>
          {(row.local || row.rating) && (
            <div className="type-support mt-0.5 flex flex-wrap items-center gap-x-3">
              {row.local && <LocalMark>{t("localShop")}</LocalMark>}
              {row.rating && <span className="tabular">★ {row.rating.toFixed(1)}{row.ratings ? ` (${formatCount(row.ratings, locale)})` : ""}</span>}
            </div>
          )}
        </div>
      </div>
      <a href={directionsUrl({ location: row.at, googlePlaceId: row.placeId })} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}><Navigation aria-hidden />{ui("directions")}</a>
      <div data-store-hours={row.hours ? "listed" : "unknown"} className="col-span-2 col-start-2 row-start-2 mt-2 sm:me-56">
        {row.hours ? <DayBar hours={row.hours} timezone={row.zone} /> : <p className="type-support text-muted-foreground">{t("hoursUnlisted")}</p>}
      </div>
      {/* From here on a wide row has room for hours and control on one line, so they share a cell. */}
      <details open={alone || undefined} onToggle={onToggle} className="group/more col-span-2 col-start-2 row-start-3 sm:row-start-2 sm:mt-2">
        <summary className={cn("type-support flex relative min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-muted-foreground hover:text-foreground sm:ms-auto sm:pointer-fine:-mt-1.5 sm:pointer-fine:min-h-9 [&::-webkit-details-marker]:hidden", phone && "max-sm:me-28")}>
          {t(row.hours && phone ? "rowHoursPhone" : phone ? "rowPhone" : row.hours ? "rowHours" : "rowScore")}
          <span className="sr-only">: {lead}</span>
          <ChevronDown aria-hidden className="size-4 shrink-0 transition-transform duration-base group-open/more:rotate-180" />
        </summary>
        <Details row={row} city={city} />
      </details>
      {phone && <a data-store-phone href={telUrl(phone)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "col-start-3 row-start-3 mt-1.5 justify-self-end sm:hidden")}><Phone aria-hidden />{ui("call")}</a>}
    </li>
  );
});

/** Short facts on one line with dots between them. Where a line breaks, the dot goes too. */
function Facts({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("overflow-hidden", className)}>
      <span className="-ms-3 flex flex-wrap">
        {Children.toArray(children).map((fact, i) => <span key={i} className="relative ps-3 before:absolute before:start-1 before:content-['·']">{fact}{" "}</span>)}
      </span>
    </p>
  );
}

/** Everything about the store that does not decide the trip on its own. Flat: nothing here opens again. */
function Details({ row, city }: { row: CityRow; city: string }) {
  const ui = useTranslations("ui");
  const l = useTranslations("listing");
  const page = useTranslations("store");
  const locale = useLocale();
  const { score, source, website, phone, facts } = row;
  const week = parseHours(row.hours);
  const departments = facts.filter(fact => fact.department), practical = facts.filter(fact => !fact.department);
  const origins = facts.filter((fact, i) => facts.findIndex(other => other.url === fact.url) === i);
  const money = (value: number | null) => formatCurrency(value, { locale });
  const measures: [string, string][] = score ? [
    [ui("medianHomeValue"), money(score.factors.medianHomeValue)],
    [ui("medianHouseholdIncome"), money(score.factors.medianHouseholdIncome)],
    [ui("pctBachelorsPlus"), formatPercent(score.factors.pctBachelorsPlus, locale)],
    [ui("medianGrossRent"), score.factors.medianGrossRent === null ? "—" : ui("monthly", { amount: money(score.factors.medianGrossRent) })],
    [l("walkability"), score.walkability === null ? "—" : `${formatCount(Math.round(score.walkability), locale)}/${formatCount(100, locale)}`],
  ] : [];
  return (
    <div className="type-support pb-4 group-open/more:animate-in group-open/more:fade-in-0 group-open/more:duration-base">
      <div className="grid gap-x-8 gap-y-5 pt-1 sm:grid-cols-2 sm:pt-7">
        <div className="space-y-3">
          <p><bdi dir="ltr">{[row.street, row.place ?? city, [row.region, row.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</bdi></p>
          {week ? (
            <dl className="grid w-fit grid-cols-[auto_auto] gap-x-4">
              {summarizeWeek(week, locale, ui("weekdaysShort").split(" "), { closed: ui("closedDay"), allDay: ui("allDay") }).split(", ").map(line => {
                const gap = line.indexOf(" ");
                return <div key={line} className="contents"><dt className="text-muted-foreground">{line.slice(0, gap)}</dt><dd className="tabular">{line.slice(gap + 1)}</dd></div>;
              })}
            </dl>
          ) : <p>{ui("hoursNotListed")}</p>}
          <div className="flex flex-col items-start">
            {phone && <a data-store-phone href={telUrl(phone)} className={cn("inline-flex min-h-11 items-center sm:pointer-fine:min-h-8", textLink)}><span className="sr-only">{ui("call")} </span><bdi dir="ltr" className="tabular">{formatPhone(phone)}</bdi></a>}
            {website && <a data-store-website href={website} target="_blank" rel="noopener noreferrer" className={cn("inline-flex min-h-11 items-center sm:pointer-fine:min-h-8", textLink)}><span className="sr-only">{ui("website")} </span><bdi dir="ltr">{prettyDomain(website)}</bdi></a>}
          </div>
          {departments.length > 0 && <div><p className="font-medium">{departments.map(fact => l(fact.field)).join(" · ")}</p><p className="text-muted-foreground">{l("departmentNote")}</p></div>}
          {practical.map(fact => <div key={fact.id}><p><span className="font-medium">{l(fact.field)}:</span> <bdi>{fact.text}</bdi></p>{fact.caveat && <p className="text-muted-foreground">{fact.caveat}</p>}</div>)}
          {origins.map(fact => <p key={fact.url} className="text-muted-foreground"><a href={fact.url} target="_blank" rel="noopener noreferrer" className={textLink}><bdi>{fact.source}</bdi></a> · {l("checked")}: {fact.checked}</p>)}
        </div>
        <div>
          <p className="flex items-center gap-2 font-medium">
            {score && <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: scoreColor(score.total) }} />}
            <span>{ui("score")}{score ? <> <span className="tabular" data-score-total={score.total}>{formatCount(score.total, locale)}</span><span className="font-normal text-muted-foreground">/{formatCount(100, locale)}</span></> : <span className="font-normal text-muted-foreground"> · {ui("notScored")}</span>}</span>
          </p>
          <dl className="mt-1 text-muted-foreground">
            {measures.map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="tabular whitespace-nowrap">{value}</dd></div>)}
          </dl>
        </div>
      </div>
      <div className="mt-4 text-[0.8125rem] text-muted-foreground">
        <Facts>
          <>{l("source")}: {source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer" className={textLink}>{source.official ? l("operatorWebsite") : source.name}</a> : source.name ?? l("unknown")}</>
          <>{l("retrieved")}: {source.fetched ?? l("unknown")}</>
          {source.updated && <>{l("sourceDate")}: {source.updated}</>}
        </Facts>
        {source.hours && <p>{source.hours === "openstreetmap" ? <>{l("hoursFromOsm")} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={textLink}>© OpenStreetMap</a></> : l("hoursFromOperator")}</p>}
        {source.verified && <p>{l("verifiedOnline", { date: source.verified })}. {l("verificationMethod")}</p>}
        <div className="mt-1 flex flex-wrap items-center"><span>{page("report")}</span><ReportListing storeId={row.id} storeName={`${row.name}${row.street ? `, ${row.street}` : ""}`} /></div>
      </div>
    </div>
  );
}
