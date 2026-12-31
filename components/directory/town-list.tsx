import { useLocale, useTranslations } from "next-intl";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Fold } from "./parts";
import { PlaceRow } from "./place-link";
import type { Place } from "./places";
import { COLUMNS, PLACES } from "./styles";

/** Past this many towns the list starts closed. The field above it finds any of them. */
const OPEN_UP_TO = 24;

/** The towns of a state that have a store but no page of their own yet, A to Z. */
export function TownList({ code, towns }: { code: string; towns: readonly Place[] }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  return (
    <Fold open={towns.length <= OPEN_UP_TO} title={t("moreTowns", { n: towns.length, count: formatCount(towns.length, locale) })}>
      <ul className={cn(PLACES, COLUMNS)}>{towns.map(place => <PlaceRow key={place[0]} place={place} code={code} hub="goodwill" />)}</ul>
    </Fold>
  );
}
