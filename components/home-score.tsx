import { useLocale, useTranslations } from "next-intl";
import { formatPercent } from "@/lib/format";
import { WEIGHTS } from "@/lib/reference-ranges";
import type { FactorKey } from "@/lib/types";
import { VISIT_SCORE_MODEL } from "@/lib/visit-score";

const FACTORS: FactorKey[] = ["medianHomeValue", "medianHouseholdIncome", "pctBachelorsPlus", "medianGrossRent"];
/** Ink, from strong to faint. Not the score's own colors, which stand for a store's result. */
const TONES = ["bg-foreground/90", "bg-foreground/70", "bg-foreground/53", "bg-foreground/39", "bg-foreground/28"];

const WALKABILITY = VISIT_SCORE_MODEL.maxWalkabilityWeight;

/** What the Visit score is made of, to scale. */
export function HomeScore() {
  const t = useTranslations("pages");
  const locale = useLocale();
  const parts = [...FACTORS.map(key => ({ key, share: WEIGHTS[key] * (1 - WALKABILITY) * 100 })), { key: "walkability", share: WALKABILITY * 100 }];
  return (
    <figure>
      <div aria-hidden className="flex h-10 gap-0.5">
        {parts.map(({ key, share }, i) => <span key={key} className={`${TONES[i]} first:rounded-s-md last:rounded-e-md`} style={{ width: `${share}%` }} />)}
      </div>
      <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-y-2">
        {parts.map(({ key, share }, i) => (
          <li key={key} className="flex items-center gap-3">
            <span aria-hidden className={`size-3 shrink-0 rounded-[3px] ${TONES[i]}`} />
            <span className="min-w-0 wrap-anywhere">{t(`landing.part_${key}`)}</span>
            <span className="tabular ms-auto font-medium">{formatPercent(Math.round(share), locale)}</span>
          </li>
        ))}
      </ul>
      <figcaption className="type-support mt-4 text-muted-foreground">{t("landing.partsNote")}</figcaption>
    </figure>
  );
}
