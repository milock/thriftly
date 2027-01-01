import { useTranslations } from "next-intl";
import { scoreColor } from "@/lib/score-color";

/** What the pin colors mean: the Thrift score, from low to high. */
export function ScoreRamp() {
  const t = useTranslations("thrift");
  return <span className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-8 rounded-full" style={{ backgroundImage: `linear-gradient(to right, ${[40, 52, 64, 73, 87].map(scoreColor).join(", ")})` }} />{t("pins")}</span>;
}
