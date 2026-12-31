"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import type { GoodsScore } from "@/lib/types";
import { ScoreBreakdown } from "@/components/score-breakdown";
import { ScoreRing } from "@/components/score-ring";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { formatCount } from "@/lib/format";
import { scoreColor } from "@/lib/score-color";
import { cn } from "@/lib/utils";

/** A score is a control: activate it to see where the number comes from. */
export function ScoreDetails({ score, children, className }: { score: GoodsScore; children?: ReactNode; className?: string }) {
  const t = useTranslations("listing");
  const [open, setOpen] = useState(false);
  // Focus goes to the panel itself. Its only link is at the end, and would scroll the score away.
  const panel = useRef<HTMLDivElement>(null);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger aria-label={t("openScore", { score: Math.round(score.total) })} className={cn("group/score press relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg", className)}>
      {children ?? <ScoreRing score={score.total} size={56} />}
    </PopoverTrigger>
    <PopoverContent ref={panel} initialFocus={panel} align="end" className="max-h-[min(var(--available-height),75vh,36rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto">
      <PopoverTitle>{t("visitScore")}</PopoverTitle>
      <ScoreBreakdown score={score} />
    </PopoverContent>
  </Popover>;
}

/** The score as one quiet figure, for rows. The dotted line says that it can be opened. */
export function ScoreFigure({ score, className }: { score: GoodsScore; className?: string }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const total = Math.round(score.total);
  return <ScoreDetails score={score} className={className}>
    <span className="tabular inline-flex items-center gap-1.5 text-sm text-muted-foreground group-hover/score:text-foreground">
      <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: scoreColor(total) }} />
      <span className="underline decoration-dotted decoration-muted-foreground/60 underline-offset-4">{t("scoreShort")} <span className="font-medium text-foreground">{formatCount(total, locale)}</span></span>
    </span>
  </ScoreDetails>;
}
