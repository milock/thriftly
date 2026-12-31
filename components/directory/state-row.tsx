import { useLocale, useTranslations } from "next-intl";
import { formatCount } from "@/lib/format";
import { stateCount, type StatePlaces } from "./places";

/** The number of stores beside a state. */
export function StateCount({ state }: { state: StatePlaces }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  const { count, near } = stateCount(state);
  return <span className="tabular type-support shrink-0 text-muted-foreground">{near ? t("countNear", { count: formatCount(count, locale) }) : formatCount(count, locale)}</span>;
}

/** The line under a row, which is also its bar: the darker part is this state's stores against the state with the most. */
export function ShareLine({ share }: { share: number }) {
  return <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-track/60"><span className="block h-full bg-foreground/55" style={{ width: `${Math.round(share * 1000) / 10}%` }} /></span>;
}
