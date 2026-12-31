import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatCount } from "@/lib/format";
import type { LatLng, Store } from "@/lib/types";
import type { Side } from "./home-country";

export type HomeCity = { slug: string; name: string; state: string; stores: readonly Store[]; location: LatLng; side: Side };

/** How many cities a phone lists. The rest are one tap away with all the others. */
const ON_A_PHONE = 8;

/** Cities by how many stores are near them. */
export function HomeCities({ cities }: { cities: readonly HomeCity[] }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  return (
    <ul data-home-cities className="-mx-3 grid gap-x-6 sm:auto-cols-fr sm:grid-flow-col sm:grid-rows-[repeat(var(--two),auto)] min-[68rem]:grid-rows-[repeat(var(--three),auto)]" style={{ "--two": Math.ceil(cities.length / 2), "--three": Math.ceil(cities.length / 3) } as React.CSSProperties}>
      {cities.map(({ slug, name, state, stores }, i) => (
        <li key={slug} className={i < ON_A_PHONE ? undefined : "max-sm:hidden"}>
          <Link href={`/thrift-stores/${slug}`} prefetch={false} className="group flex min-h-12 flex-wrap items-baseline justify-between gap-x-2.5 rounded-lg border-b border-border px-3 py-3 transition-colors active:bg-accent">
            <span className="type-row underline-offset-4 group-hover:underline"><bdi>{name}, {state}</bdi></span>
            <span className="tabular type-support text-muted-foreground">{t("mapStores", { n: stores.length, count: formatCount(stores.length, locale) })}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
