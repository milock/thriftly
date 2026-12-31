"use client";

import { ChevronDown, Navigation, Phone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Children, memo, useState, type ReactNode } from "react";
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

/**
 * For the list around the rows. Styles that every row repeats many times are written once here,
 * which keeps a page of 40 stores about a fifth smaller.
 */
export const ROWS = cn(
  // Rows follow the width of the list measured in text, so large text gets the phone layout too.
  // At 200% on a small phone, what follows the name also takes the room under the number.
  "@container @max-3xs:[&>li>*:nth-child(n+3)]:col-span-full @max-[19rem]:[&>li>div>a]:px-2 @max-[19rem]:[&>li>div>a]:gap-1",
  "[&_li>b]:flex [&_li>b]:size-[1.625rem] [&_li>b]:items-center [&_li>b]:justify-center [&_li>b]:rounded-full [&_li>b]:border [&_li>b]:border-foreground/50 [&_li>b]:text-[0.8125rem] [&_li>b]:leading-none [&_li>b]:font-semibold [&_li>b]:tabular-nums [&_li>b]:transition-colors",
  "[&_li:target>b]:border-foreground [&_li:target>b]:bg-foreground [&_li:target>b]:text-background [&_li[data-active]>b]:border-foreground [&_li[data-active]>b]:bg-foreground [&_li[data-active]>b]:text-background",
  "[&_[data-facts]]:overflow-hidden [&_[data-facts]>span]:-ms-3 [&_[data-facts]>span]:flex [&_[data-facts]>span]:flex-wrap [&_[data-facts]>span>span]:relative [&_[data-facts]>span>span]:ps-3 [&_[data-facts]>span>span]:before:absolute [&_[data-facts]>span>span]:before:start-1 [&_[data-facts]>span>span]:before:content-['·']",
  "[&_details_a]:underline [&_details_a]:decoration-border [&_details_a]:underline-offset-4 [&_details_a:hover]:decoration-current",
  // The report control shows only a flag. Its own name, printed beside it, makes one button of the two.
  "[&_[data-report-listing]>button]:w-auto [&_[data-report-listing]>button]:justify-start [&_[data-report-listing]>button]:gap-2 [&_[data-report-listing]>button]:text-start [&_[data-report-listing]>button]:text-[0.8125rem] [&_[data-report-listing]>button]:after:underline [&_[data-report-listing]>button]:after:decoration-border [&_[data-report-listing]>button]:after:underline-offset-4 [&_[data-report-listing]>button]:after:content-[attr(title)] [&_[data-report-listing]_svg]:shrink-0",
  "[&_dl]:text-muted-foreground [&_dd]:tabular-nums [&_[data-measures]>div]:flex [&_[data-measures]>div]:justify-between [&_[data-measures]>div]:gap-x-4 [&_[data-measures]>div]:flex-wrap [&_[data-measures]_dt]:min-w-0 [&_[data-measures]_dd]:whitespace-nowrap",
);

/**
 * One store in a city list. Closed it holds what the decision needs: which store, whether it
 * is open, how far, and Directions. Everything else sits behind one control and stays in the
 * page for search engines and find-in-page.
 */
export const CityStoreRow = memo(function CityStoreRow({ row, fromYou, city, hidden, hideName, alone, onToggle }: { row: CityRow; fromYou: boolean; city: string; hidden: boolean; hideName: boolean; alone: boolean; onToggle: () => void }) {
  const t = useTranslations("pages");
  const ui = useTranslations("ui");
  const locale = useLocale();
  // The report form needs scripts anyway, so it is not worth its weight in rows nobody opens.
  const [opened, setOpened] = useState(alone);
  const { street, name, streetLeads, place, phone, photo } = row;
  const lead = streetLeads ? street! : name;
  const title = <>
    <bdi className={row.page ? "underline decoration-border underline-offset-4 group-hover/link:decoration-current" : undefined}>{lead}</bdi>
    {streetLeads && (hideName ? <span className="sr-only">, {name}</span> : <> <bdi className="inline-block font-normal text-muted-foreground">{name}</bdi></>)}
  </>;
  // Only another town is news on a page about this one. The full address is in the details.
  const address = [streetLeads ? undefined : street, place === city ? undefined : place].filter(Boolean).join(", ");
  return (
    <li id={`store-${row.number}`} data-store-id={row.id} hidden={hidden} className={cn(
      "group/row grid scroll-mt-20 grid-cols-[1.625rem_minmax(0,1fr)] gap-x-3 border-b border-border pt-4 pb-1 [&[hidden]]:hidden @lg:grid-cols-[1.625rem_minmax(0,1fr)_auto] @lg:pb-3.5",
      "target:bg-secondary target:shadow-[-0.75rem_0_0_var(--secondary),0.75rem_0_0_var(--secondary)]")}>
      <b>{formatCount(row.number, locale)}<span className="sr-only">.</span></b>
      <div className={cn("min-w-0", photo && "@max-lg:contents @lg:flex @lg:gap-4")}>
        {photo && <StorePhoto src={photo} alt="" street={street} widths={[320, 640]} sizes="(min-width: 40rem) 9rem, 100vw" className="@max-lg:mb-3 @max-lg:aspect-[5/2] @lg:w-36 @lg:shrink-0" />}
        <div className="col-start-2 min-w-0">
          {/* To a finger the name is 44px high. What it covers below is plain text. */}
          <h3 className="type-row break-words">{row.page ? <a data-store-page href={row.page} className="group/link pointer-coarse:relative pointer-coarse:inline-block pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-2.75">{title}</a> : title}</h3>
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
      <div data-store-hours={row.hours ? "listed" : "unknown"} className="col-start-2 mt-2 @lg:col-[2/-1] @lg:row-start-2 @lg:me-56">
        {row.hours ? <DayBar hours={row.hours} timezone={row.zone} /> : <p className="type-support text-muted-foreground">{t("hoursUnlisted")}</p>}
      </div>
      <div className="col-start-2 mt-3 flex flex-wrap gap-2 @lg:col-start-3 @lg:row-start-1 @lg:mt-0">
        <a href={directionsUrl({ location: row.at, googlePlaceId: row.placeId })} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}><Navigation aria-hidden />{ui("directions")}</a>
        {phone && <a data-store-phone href={telUrl(phone)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "@lg:hidden")}><Phone aria-hidden />{ui("call")}</a>}
      </div>
      {/* A wide row has room for hours and control on one line, so there they share a cell. */}
      <details open={alone || undefined} onToggle={() => { setOpened(true); onToggle(); }} className="group/more col-start-2 @lg:col-[2/-1] @lg:row-start-2 @lg:mt-2">
        <summary className="type-support relative flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-muted-foreground hover:text-foreground @lg:ms-auto @lg:pointer-fine:-mt-1.5 @lg:pointer-fine:min-h-9 [&::-webkit-details-marker]:hidden">
          {t(row.hours && phone ? "rowHoursPhone" : phone ? "rowPhone" : row.hours ? "rowHours" : "rowScore")}
          <span className="sr-only">{`: ${lead}`}</span>
          <ChevronDown aria-hidden className="size-4 shrink-0 transition-transform duration-base group-open/more:rotate-180" />
        </summary>
        <Details row={row} city={city} opened={opened} />
      </details>
    </li>
  );
});

/** Short facts on one line with dots between them. Where a line breaks, the dot goes too. */
function Facts({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p data-facts className={className}>
      <span>{Children.toArray(children).map((fact, i) => <span key={i}>{fact}{" "}</span>)}</span>
    </p>
  );
}

/** Everything about the store that does not decide the trip on its own. Flat: nothing here opens again. */
function Details({ row, city, opened }: { row: CityRow; city: string; opened: boolean }) {
  const ui = useTranslations("ui");
  const l = useTranslations("listing");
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
    <div className="type-support pb-4 group-open/more:group-data-fade/more:animate-in group-open/more:group-data-fade/more:fade-in-0 group-open/more:duration-base">
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 pt-1 @lg:grid-cols-2 @lg:pt-7">
        <div className="min-w-0 space-y-3 wrap-anywhere">
          <p><bdi dir="ltr">{[row.street, row.place ?? city, [row.region, row.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</bdi></p>
          {week ? (
            <dl className="grid w-fit grid-cols-[auto_auto] gap-x-4">
              {summarizeWeek(week, locale, ui("weekdaysShort").split(" "), { closed: ui("closedDay"), allDay: ui("allDay") }).split(", ").map(line => {
                const gap = line.indexOf(" ");
                return <div key={line} className="contents"><dt>{line.slice(0, gap)}</dt><dd className="text-foreground">{line.slice(gap + 1)}</dd></div>;
              })}
            </dl>
          ) : <p>{ui("hoursNotListed")}</p>}
          <div className="flex flex-col items-start">
            {phone && <a data-store-phone href={telUrl(phone)} className="inline-flex min-h-11 items-center sm:pointer-fine:min-h-8"><span className="sr-only">{`${ui("call")} `}</span><bdi dir="ltr" className="tabular">{formatPhone(phone)}</bdi></a>}
            {website && <a data-store-website href={website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center sm:pointer-fine:min-h-8"><span className="sr-only">{`${ui("website")} `}</span><bdi dir="ltr">{prettyDomain(website)}</bdi></a>}
          </div>
          {departments.length > 0 && <div><p className="font-medium">{departments.map(fact => l(fact.field)).join(" · ")}</p><p className="text-muted-foreground">{l("departmentNote")}</p></div>}
          {practical.map(fact => <div key={fact.id}><p><span className="font-medium">{l(fact.field)}:</span> <bdi>{fact.text}</bdi></p>{fact.caveat && <p className="text-muted-foreground">{fact.caveat}</p>}</div>)}
          {origins.map(fact => <p key={fact.url} className="text-muted-foreground"><a href={fact.url} target="_blank" rel="noopener noreferrer"><bdi>{fact.source}</bdi></a> · {l("checked")}: {fact.checked}</p>)}
        </div>
        <div>
          <p className="flex items-center gap-2 font-medium">
            {score && <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: scoreColor(score.total) }} />}
            <span>{ui("score")}{score ? <> <span className="tabular" data-score-total={score.total}>{formatCount(score.total, locale)}</span><span className="font-normal text-muted-foreground">{`/${formatCount(100, locale)}`}</span></> : <span className="font-normal text-muted-foreground"> · {ui("notScored")}</span>}</span>
          </p>
          <dl data-measures className="mt-1">
            {measures.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </div>
      </div>
      <div className="mt-4 text-[0.8125rem] text-muted-foreground">
        <Facts>
          <>{`${l("source")}: `}{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.official ? l("operatorWebsite") : source.name}</a> : source.name ?? l("unknown")}</>
          {`${l("retrieved")}: ${source.fetched ?? l("unknown")}`}
          {source.updated && `${l("sourceDate")}: ${source.updated}`}
        </Facts>
        {source.hours && <p>{source.hours === "openstreetmap" ? <>{l("hoursFromOsm")} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a></> : l("hoursFromOperator")}</p>}
        {source.verified && <p>{l("verifiedOnline", { date: source.verified })}. {l("verificationMethod")}</p>}
        <div className="mt-1 min-h-11">{opened && <ReportListing storeId={row.id} storeName={`${row.name}${row.street ? `, ${row.street}` : ""}`} />}</div>
      </div>
    </div>
  );
}
