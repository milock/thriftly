import { useLocale, useTranslations } from "next-intl";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { stateCount, type StatePlaces } from "./places";

/** The number of stores beside a state. */
export function StateCount({ state }: { state: StatePlaces }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  const { count, near } = stateCount(state);
  return <span className="tabular type-support min-w-7 shrink-0 text-end text-muted-foreground">{near ? t("countNear", { count: formatCount(count, locale) }) : formatCount(count, locale)}</span>;
}

/** A state's stores against the state with the most, as a short bar that ends at the number. The bars line up down a column. */
export function ShareBar({ share, className }: { share: number; className?: string }) {
  if (!share) return null;
  return <span aria-hidden className={cn("flex h-1.5 w-14 shrink-0 justify-end", className)}><span className="min-w-0.5 rounded-full bg-foreground/30" style={{ width: `${Math.round(share * 100)}%` }} /></span>;
}
