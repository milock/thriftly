import { useLocale, useTranslations } from "next-intl";
import { formatPercent } from "@/lib/format";
import { PART_KEYS } from "@/lib/score-view";
import { PARTS } from "@/lib/store-score";

/** Ink, from strong to faint. Not the score's own colors, which stand for a store's result. */
const TONES = ["bg-foreground/90", "bg-foreground/70", "bg-foreground/55", "bg-foreground/44", "bg-foreground/36", "bg-foreground/31", "bg-foreground/27", "bg-foreground/23", "bg-foreground/19", "bg-foreground/15"];

/** What the Thrift score is made of, to scale. */
export function HomeScore() {
  const t = useTranslations("thrift");
  const locale = useLocale();
  return (
    <figure>
      <div aria-hidden className="flex h-10 gap-0.5">
        {PART_KEYS.map((key, i) => <span key={key} className={`${TONES[i]} first:rounded-s-md last:rounded-e-md`} style={{ width: `${PARTS[key].weight * 100}%` }} />)}
      </div>
      <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-2 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-5">
        {PART_KEYS.map((key, i) => (
          <li key={key} className="flex items-center gap-3">
            <span aria-hidden className={`size-3 shrink-0 rounded-[3px] ${TONES[i]}`} />
            <span className="min-w-0 wrap-anywhere">{t(`part_${key}`)}</span>
            <span className="tabular ms-auto font-medium">{formatPercent(PARTS[key].weight * 100, locale)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
