"use client";

import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { localizedPath } from "@/i18n/routing";
import { formatCount } from "@/lib/format";
import { scoreColor, scoreInk } from "@/lib/score-color";
import { scoreRows, shownScore } from "@/lib/score-view";
import type { StoreScore } from "@/lib/types";
import { cn } from "@/lib/utils";

const SIZES = { sm: "size-11 rounded-xl text-lg", lg: "size-16 rounded-2xl text-[1.75rem]" };

/** The score on its color, the one thing in a list to compare at a glance. A dash means too few ratings. */
export function ScoreTile({ score, size = "sm", label, className }: { score: StoreScore; /** Said in place of "Thrift score" when the number is one part of it. */ label?: string; size?: keyof typeof SIZES; className?: string }) {
  const t = useTranslations("thrift");
  const locale = useLocale();
  const total = shownScore(score);
  return (
    <span data-score={total ?? "none"} className={cn("tabular inline-flex shrink-0 items-center justify-center leading-none font-semibold tracking-tight", SIZES[size], total === null && "border border-dashed border-foreground/30 text-muted-foreground", className)} style={total === null ? undefined : { backgroundColor: scoreColor(total), color: scoreInk(total) }}>
      <span aria-hidden>{total === null ? "–" : formatCount(total, locale)}</span>
      <span className="sr-only">{total === null ? t("none") : label ?? t("aria", { score: total })}</span>
    </span>
  );
}

/** The nine parts of the score, each with its points and a bar for how much of them it got. */
export function ScoreParts({ score, className }: { score: StoreScore; className?: string }) {
  const t = useTranslations("thrift");
  const locale = useLocale();
  const total = shownScore(score);
  if (total === null) return <p className={cn("text-pretty text-muted-foreground", className)}>{t("noneNote")}</p>;
  const rows = scoreRows(score);
  return (
    <div className={className} data-score-total={total}>
      <dl className="space-y-1.5 text-[0.9375rem] leading-snug">
        {rows.map(({ key, points, most, known }) => (
          <div key={key} data-score-part={key} data-points={points} className="grid grid-cols-[minmax(0,1fr)_minmax(3rem,24%)_3.5rem] items-center gap-x-3">
            <dt>{t(`part_${key}`)}</dt>
            <dd aria-hidden className="h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]"><div className="h-full rounded-full" style={{ width: `${points / most * 100}%`, backgroundColor: known ? scoreColor(total) : "color-mix(in oklch, var(--foreground) 25%, transparent)" }} /></dd>
            <dd className="tabular text-end"><span className="font-medium">{formatCount(points, locale)}</span><span className="text-muted-foreground"> / {formatCount(most, locale)}</span></dd>
          </div>
        ))}
      </dl>
      {rows.some(row => !row.known) && <p className="mt-3 text-[0.8125rem] text-muted-foreground">{t("typical", { parts: new Intl.ListFormat(locale).format(rows.filter(row => !row.known).map(row => t(`part_${row.key}`).toLocaleLowerCase(locale))) })}</p>}
    </div>
  );
}

/** The tile as a control: open it to see where the number comes from. */
export function ScoreButton({ score, className }: { score: StoreScore; className?: string }) {
  const t = useTranslations("thrift");
  const locale = useLocale();
  // Focus goes to the panel itself. Its only link is at the end, and would scroll the score away.
  const panel = useRef<HTMLDivElement>(null);
  const total = shownScore(score);
  return (
    <Popover>
      <PopoverTrigger data-score-button aria-label={total === null ? t("none") : t("open", { score: total })} className={cn("press relative rounded-xl hover:brightness-95", className)}><ScoreTile score={score} /></PopoverTrigger>
      <PopoverContent ref={panel} initialFocus={panel} align="end" className="max-h-[min(var(--available-height),75vh,36rem)] w-[min(20rem,calc(100vw-2rem))] gap-3 overflow-y-auto text-[0.9375rem]">
        <div className="flex items-center gap-3"><ScoreTile score={score} /><PopoverTitle>{t("name")}</PopoverTitle></div>
        <ScoreParts score={score} />
        <a className="inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4" href={localizedPath("/how-we-score", locale)}>{t("how")}</a>
      </PopoverContent>
    </Popover>
  );
}
