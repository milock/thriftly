import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CountryLight } from "@/components/dot-map/country-light";
import { storeBrandId, type StoreBrand } from "@/lib/brands";
import { COUNTRY, lightDots, projectCountry, type Point } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { shownScore } from "@/lib/score-view";
import type { ScoredStore } from "@/lib/types";

/** At this size a dot covers about this many drawing units. */
const DOT = 17;

/** The fewer stores a chain has, the larger its dots, or a chain of thirty would be specks beside one of two thousand. */
const dotSize = (count: number) => Math.round(Math.max(20, 79 - 5.4 * Math.log2(Math.max(1, count))));

/** The dots of a small country, without the ones that would be hidden under another. */
function smallCountry(stores: readonly ScoredStore[]) {
  const kept: { at: Point; score: number | null }[] = [];
  for (const { location, score } of stores) {
    const at = projectCountry(location);
    if (at && !kept.some(({ at: [x, y] }) => Math.hypot(x - at[0], y - at[1]) < DOT)) kept.push({ at, score: shownScore(score) });
  }
  return lightDots(kept);
}

const footprint = (brand: StoreBrand) => `${brand.id}-stores`;

/**
 * Each chain in ink over all of them together, at one scale, so their reach can be compared.
 * A chain's dots are in the page once. The other maps repeat them in grey.
 */
export function HomeKinds({ brands, stores }: { brands: readonly StoreBrand[]; stores: readonly ScoredStore[] }) {
  const t = useTranslations("pages");
  const d = useTranslations("directory");
  const locale = useLocale();
  return (
    <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-3 sm:gap-y-10 lg:grid-cols-5">
      {brands.map(brand => {
        const own = stores.filter(store => storeBrandId(store) === brand.id);
        const { d: dots, levels } = smallCountry(own), width = COUNTRY.width - 40;
        return (
          <li key={brand.id}>
            <Link href={`/${brand.id}`} prefetch={false} className="group grid -m-3 grid-cols-[38%_minmax(0,1fr)] items-center gap-x-[min(1rem,4%)] rounded-lg p-3 transition-colors active:bg-accent sm:block">
              <div className="relative">
              <svg aria-hidden viewBox={`20 30 ${COUNTRY.width - 40} ${COUNTRY.height - 30}`} className="h-auto w-full fill-none" strokeLinecap="round">
                <g className="stroke-foreground/25 dark:stroke-foreground/35" strokeWidth={DOT}>{brands.map(other => other !== brand && <use key={other.id} href={`#${footprint(other)}`} />)}</g>
                <g className="stroke-foreground/85" strokeWidth={dotSize(own.length)}><path id={footprint(brand)} data-kind-dots d={dots} /></g>
              </svg>
              <CountryLight levels={levels} size={[0, dotSize(own.length) / width * 100, 99]} view={[20, 30, width]} />
              </div>
              <div className="sm:mt-3">
                <h3 className="type-row underline-offset-4 group-hover:underline"><bdi>{brand.name}</bdi></h3>
                <p className="type-support">{t("landing.kindCount", { n: own.length, count: formatCount(own.length, locale) })}</p>
                <p className="type-support text-muted-foreground">{d(brand.sourcingModel)}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
