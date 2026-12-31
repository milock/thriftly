import { useLocale, useTranslations } from "next-intl";
import { Navigation } from "lucide-react";
import { StreetMap } from "@/components/street-map";
import { OpenToday } from "@/components/open-today";
import { ScoreTile } from "@/components/thrift-score";
import { buttonVariants } from "@/components/ui/button";
import { directionsUrl } from "@/lib/format";
import { storeHref, storeLabel } from "@/lib/store-link";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A city's local shops beside a map that also shows every other store around them. */
export function HomeLocal({ shops, around, label, children }: {
  shops: readonly ScoredStore[];
  /** Every store near the center, the local shops included. */
  around: readonly ScoredStore[];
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
          {shops.map(shop => {
            const href = storeHref(shop, locale);
            const name = <bdi>{shop.name}</bdi>;
            return (
              <li key={shop.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 py-4">
                <h3 className="type-row @max-md:col-span-2 @max-md:pe-3">{href ? <a href={href} className="-my-2.75 inline-block py-2.75 underline decoration-foreground/25 underline-offset-4 hover:decoration-current">{name}</a> : name}</h3>
                <p className="type-support col-start-1 text-muted-foreground"><bdi>{shop.street}</bdi></p>
                <a href={directionsUrl(shop)} target="_blank" rel="noopener noreferrer" aria-label={`${t("directions")}: ${shop.name}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "col-start-2 col-end-4 row-start-3 mt-2 self-start @md:col-end-3 @md:row-span-2 @md:row-start-1 @md:mt-0 @max-[17rem]:col-span-full @max-[17rem]:col-start-1 @max-[17rem]:row-start-4 @max-[17rem]:mt-3 @max-[17rem]:justify-self-start")}><Navigation aria-hidden />{t("directions")}</a>
                <OpenToday hours={shop.openingHours} timezone={shop.timezone} className="col-start-1 mt-1.5 @md:col-span-2" />
                <ScoreTile score={shop.score} className="col-start-3 row-span-2 row-start-1" />
              </li>
            );
          })}
        </ol>
      </div>
      <StreetMap label={label} fit={shops.map(shop => shop.id)} className="h-96 md:h-[34rem]" stores={around.map(store => ({
        id: store.id, at: store.location, name: storeLabel(store), place: store.street, href: storeHref(store, locale), score: store.score, hours: store.openingHours, zone: store.timezone,
      }))} />
    </div>
  );
}
