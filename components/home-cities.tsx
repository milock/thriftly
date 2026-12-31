import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { groupByHours } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import type { LatLng, Store } from "@/lib/types";
import { HomeCityDots } from "./home-city-dots";
import type { Side } from "./home-country";

export type HomeCity = { slug: string; name: string; state: string; stores: readonly Store[]; location: LatLng; side: Side };

/** How many cities a phone lists. The rest are one tap away with all the others. */
const ON_A_PHONE = 8;

/** Cities by how many stores are near them. Each store is a dot, in blocks of ten, green while it is open. */
export function HomeCities({ cities }: { cities: readonly HomeCity[] }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  return (
    <ul data-home-cities className="-mx-3 grid gap-x-6 sm:auto-cols-fr sm:grid-flow-col sm:grid-rows-[repeat(var(--two),auto)] min-[68rem]:grid-rows-[repeat(var(--three),auto)]" style={{ "--two": Math.ceil(cities.length / 2), "--three": Math.ceil(cities.length / 3) } as React.CSSProperties}>
      {cities.map(({ slug, name, state, stores }, i) => {
        const count = formatCount(stores.length, locale);
        const { zones, groups } = groupByHours(stores.map(store => ({ at: [0, 0], hours: store.openingHours, timezone: store.timezone })));
        return (
          <li key={slug} className={i < ON_A_PHONE ? undefined : "max-sm:hidden"}>
            <Link href={`/thrift-stores/${slug}`} prefetch={false} className="group flex flex-wrap items-baseline gap-x-2.5 rounded-lg px-3 py-3 transition-colors active:bg-accent">
              <span className="type-row underline-offset-4 group-hover:underline"><bdi>{name}, {state}</bdi></span>
              <span className="tabular text-[1.0625rem] leading-[1.35] text-muted-foreground"><span aria-hidden>{count}</span><span className="sr-only">{t("mapStores", { n: stores.length, count })}</span></span>
              <HomeCityDots total={stores.length} zones={zones} groups={groups.map(({ zone, week, count }) => ({ zone, week, count }))} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
