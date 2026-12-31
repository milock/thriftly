import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { StoreBrand } from "@/lib/brands";
import { datasetGeneratedAt } from "@/lib/locate";
import { Questions } from "./parts";

/** What the list covers, how it is counted and where it comes from. The same answers on every hub and state page. */
export function HubQuestions({ brand }: { brand?: StoreBrand }) {
  const t = useTranslations("directory");
  const ui = useTranslations("ui");
  const p = useTranslations("pages");
  const locale = useLocale();
  const date = datasetGeneratedAt(brand ? [brand.id] : []);
  return <Questions items={[
    { question: brand ? t("askAllBrand", { brand: brand.name }) : t("askAll"), answer: <><p>{t("coverageNote")}</p>{brand && <p><a href={brand.website} target="_blank" rel="noopener noreferrer">{t("officialLocator", { brand: brand.name })}</a></p>}</> },
    { question: t("askOpen"), answer: <p>{t("answerOpen")}</p> },
    { question: t("askScore"), answer: <><p>{ui("methodIntro")}</p><p><Link href="/how-we-score">{p("methodShort")}</Link></p></> },
    { question: t("askSource"), answer: <><p>{ui("methodSource")}</p><p>{date && <>{t("sourceDate", { date: new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(date)) })}. </>}{t("independent")}</p></> },
  ]} />;
}
