"use client";

import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Info } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { localizedPath } from "@/i18n/routing";

/** What the score and the order of the list mean, beside the control that sorts them. The full method has its own page. */
export function Methodology() {
  const t = useTranslations("ui");
  const l = useTranslations("listing");
  const locale = useLocale();
  // The panel, not the link at its end, so that a short screen starts with the title.
  const panel = useRef<HTMLDivElement>(null);
  return (
    <Popover>
      <PopoverTrigger aria-label={t("howScoring")} title={t("howScoring")} className={buttonVariants({ variant: "ghost", size: "icon", className: "text-muted-foreground" })}><Info aria-hidden /></PopoverTrigger>
      <PopoverContent ref={panel} initialFocus={panel} align="end" className="max-h-[min(var(--available-height),80dvh)] w-[min(22rem,calc(100vw-2rem))] gap-2 overflow-y-auto leading-relaxed">
        <PopoverTitle>{t("howScoring")}</PopoverTitle>
        <p>{t("methodIntro")}</p>
        <p>{l("scoreMethod")}</p>
        <p>{t("localFirst")}</p>
        <a className="inline-flex min-h-11 items-center self-start underline underline-offset-4" href={localizedPath("/how-we-score", locale)}>{t("howScoreStores")}</a>
      </PopoverContent>
    </Popover>
  );
}
