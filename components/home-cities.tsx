import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatCount } from "@/lib/format";
import type { LatLng } from "@/lib/types";
import type { Side } from "./home-country";

export type HomeCity = { slug: string; name: string; state: string; count: number; location: LatLng; side: Side };

/** Drawing units from one dot to the next. */
const STEP = 8;

/** Cities by how many stores are near them, each store a dot, so the list can be read at a glance. */
export function HomeCities({ cities }: { cities: readonly HomeCity[] }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const most = Math.max(...cities.map(city => city.count));
  return (
    <ul data-home-cities className="grid gap-x-10 lg:gap-x-16 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-[repeat(var(--rows),auto)]" style={{ "--rows": Math.ceil(cities.length / 2) } as React.CSSProperties}>
      {cities.map(({ slug, name, state, count }) => (
        <li key={slug}>
          <Link href={`/thrift-stores/${slug}`} prefetch={false} className="group grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-2.5 lg:grid-cols-[9.5rem_1.75rem_minmax(0,1fr)] lg:py-1.5">
            <span className="type-row underline-offset-4 group-hover:underline"><bdi>{name}, {state}</bdi></span>
            <span className="tabular text-end font-medium"><span aria-hidden>{formatCount(count, locale)}</span><span className="sr-only">{t("mapStores", { n: count, count: formatCount(count, locale) })}</span></span>
            <svg aria-hidden viewBox={`0 0 ${most * STEP} ${STEP}`} className="col-span-full h-auto w-full fill-none stroke-dot group-hover:stroke-foreground lg:col-span-1 rtl:-scale-x-100">
              <path d={`M${STEP / 2} ${STEP / 2}H${(count - 1) * STEP + STEP / 2 + 0.01}`} strokeWidth={5.6} strokeLinecap="round" strokeDasharray={`0 ${STEP}`} />
            </svg>
          </Link>
        </li>
      ))}
    </ul>
  );
}
