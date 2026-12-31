import { useLocale, useTranslations } from "next-intl";
import { Navigation } from "lucide-react";
import { AreaMap } from "@/components/dot-map";
import { DayBar } from "@/components/day-bar";
import { ScoreTile } from "@/components/thrift-score";
import { buttonVariants } from "@/components/ui/button";
import { directionsUrl, formatCount } from "@/lib/format";
import { storeHref } from "@/lib/store-link";
import type { LatLng, ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A city's local shops, numbered on a map that also shows every chain store around them. */
export function HomeLocal({ shops, around, center, centerName, label, children }: {
  shops: readonly ScoredStore[];
  /** Every store near the center, the local shops included. */
  around: readonly ScoredStore[];
  center: LatLng;
  centerName: string;
  label: string;
  /** The heading and what stands with it. */
  children: React.ReactNode;
}) {
  const t = useTranslations("ui");
  const locale = useLocale();
  return (
    <div className="grid gap-x-8 gap-y-8 md:grid-cols-2 md:items-start lg:grid-cols-[1fr_1.05fr] lg:gap-x-16">
      <div className="@container">
        {children}
        <ol data-home-local className="mt-6 divide-y divide-border">
          {shops.map((shop, i) => {
            const href = storeHref(shop, locale);
            const name = <bdi>{shop.name}</bdi>;
            return (
              <li key={shop.id} className="grid grid-cols-[1.625rem_minmax(0,1fr)_auto_auto] gap-x-3 py-4">
                <span aria-hidden className="tabular mt-px flex size-[1.625rem] items-center justify-center rounded-full border border-foreground/50 text-[0.8125rem] font-semibold">{formatCount(i + 1, locale)}</span>
                <h3 className="type-row @max-md:col-span-2 @max-md:pe-3">{href ? <a href={href} className="-my-2.75 inline-block py-2.75 underline decoration-foreground/25 underline-offset-4 hover:decoration-current">{name}</a> : name}</h3>
                <p className="type-support col-start-2 text-muted-foreground"><bdi>{shop.street}</bdi></p>
                <a href={directionsUrl(shop)} target="_blank" rel="noopener noreferrer" aria-label={`${t("directions")}: ${shop.name}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "col-start-3 col-end-5 row-start-3 mt-2 self-start @md:col-end-4 @md:row-span-2 @md:row-start-1 @md:mt-0 @max-[17rem]:col-span-full @max-[17rem]:col-start-1 @max-[17rem]:row-start-4 @max-[17rem]:mt-3 @max-[17rem]:justify-self-start")}><Navigation aria-hidden />{t("directions")}</a>
                <DayBar hours={shop.openingHours} timezone={shop.timezone} className="col-span-1 col-start-2 mt-2 @md:col-span-3" />
                <ScoreTile score={shop.score} className="col-start-4 row-span-2 row-start-1" />
              </li>
            );
          })}
        </ol>
      </div>
      <AreaMap label={label} center={center} centerName={centerName} stores={around} markers={shops.map((shop, i) => ({
        id: shop.id, location: shop.location, number: i + 1, label: `${i + 1}. ${shop.name}, ${shop.street}`,
        href: storeHref(shop, locale) ?? undefined, hours: shop.openingHours, timezone: shop.timezone,
      }))} />
    </div>
  );
}
