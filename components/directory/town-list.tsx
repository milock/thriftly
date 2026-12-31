import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatCount } from "@/lib/format";
import { PlaceRow } from "./place-link";
import type { Place } from "./places";

/** Past this many towns the list starts closed. The field above it finds any of them. */
const OPEN_UP_TO = 24;

/** The towns of a state that have a store but no page of their own yet, A to Z. */
export function TownList({ code, towns }: { code: string; towns: readonly Place[] }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  return (
    <details open={towns.length <= OPEN_UP_TO} className="section-gap group/towns">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 border-b border-border py-2 [&::-webkit-details-marker]:hidden">
        <h2 className="type-section flex-1">{t("moreTowns", { n: towns.length, count: formatCount(towns.length, locale) })}</h2>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform duration-base group-open/towns:rotate-180" />
      </summary>
      <ul className="mt-2 columns-2 gap-x-6 sm:columns-3 sm:gap-x-10 lg:columns-4">
        {towns.map(place => <li key={place[0]} className="break-inside-avoid"><PlaceRow place={place} code={code} hub="goodwill" /></li>)}
      </ul>
    </details>
  );
}
