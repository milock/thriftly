import { useTranslations } from "next-intl";
import { CountryMap } from "@/components/dot-map";
import { Link } from "@/i18n/navigation";
import { COUNTRY, projectCountry } from "@/lib/dot-map";
import type { Store } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { HomeCity } from "./home-cities";

/** Which way a name leaves its city: out to sea or over the emptiest ground nearby. */
const SIDE = {
  left: "-translate-x-full -translate-y-1/2 pe-4",
  right: "-translate-y-1/2 ps-4",
  above: "-translate-x-1/2 -translate-y-full pb-3",
  below: "-translate-x-1/2 pt-3",
  /** To the right, past the stores of the Central Valley. */
  inland: "-translate-y-1/2 ps-10",
} as const;
export type Side = keyof typeof SIDE;

/**
 * The picture of the page. On a wide map the cities listed below are named where they are.
 * Those names are shortcuts for the pointer: the list has the same links for everyone else.
 */
export function HomeCountry({ stores, cities, label, className }: { stores: readonly Store[]; cities: readonly HomeCity[]; label: string; className?: string }) {
  const t = useTranslations("ui");
  return (
    <div className={cn("@container relative", className)}>
      <CountryMap stores={stores} label={label} sweep />
      <div aria-hidden dir="ltr" className="pointer-events-none absolute inset-x-0 top-0 hidden @2xl:block" style={{ aspectRatio: `${COUNTRY.width} / ${COUNTRY.height}` }}>
        {cities.map(({ slug, name, count, location, side }) => {
          const at = projectCountry(location);
          return at && (
            <Link key={slug} href={`/thrift-stores/${slug}`} prefetch={false} tabIndex={-1} title={t("mapStores", { n: count, count })}
              className={cn("map-halo pointer-events-auto absolute flex min-h-6 items-center text-sm leading-none font-medium whitespace-nowrap underline-offset-4 [--surface:var(--background)] hover:underline", SIDE[side])}
              style={{ left: `${at[0] / COUNTRY.width * 100}%`, top: `${at[1] / COUNTRY.height * 100}%` }}>{name}</Link>
          );
        })}
      </div>
    </div>
  );
}
