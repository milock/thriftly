import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ScoreParts, ScoreTile } from "@/components/thrift-score";
import { CityStoreRow } from "@/components/city/city-row";
import { cityRows } from "@/components/city/rows";
import type { ScoredStore } from "@/lib/types";
import { testScore, UNSCORED } from "./helpers";
import { NextIntlClientProvider, createTranslator } from "next-intl";
import { readFileSync } from "node:fs";
import { formatCurrency, formatDistance } from "@/lib/format";

const locales = ["en", "es", "zh-Hans", "zh-Hant", "tl", "vi", "ar"];
const catalogs = Object.fromEntries(locales.map((locale) => [locale, JSON.parse(readFileSync(`messages/ui/${locale}.json`, "utf8"))]));
const widgetMessages = (locale: string) => Object.fromEntries(
  ["ui", "listing", "directory", "reports", "store", "pages", "thrift"].map(namespace => [namespace, JSON.parse(readFileSync(`messages/${namespace}/${locale}.json`, "utf8"))]),
);
describe("UI locale catalogs", () => {
  it.each(locales)("%s has complete catalogs and valid plural messages", (locale) => {
    expect(Object.keys(catalogs[locale]).sort()).toEqual(Object.keys(catalogs.en).sort());
    const failures: unknown[] = [];
    const t = createTranslator({ locale, messages: catalogs[locale], onError: (error) => failures.push(error) });
    for (const count of [0, 1, 2, 3, 11, 100]) {
      for (const key of ["results", "resultsNear", "tracts", "residents"]) expect(t(key, { count, place: "San Diego" })).toBeTruthy();
    }
    expect(failures).toEqual([]);
  });
  it("uses explicit locales while retaining USD and miles", () => {
    expect(formatCurrency(1000, {locale:"en"})).toBe("$1,000");
    expect(formatCurrency(1000, {locale:"es"})).toContain("US$");
    expect(formatDistance(2.5, "es")).toMatch(/2,5\smi/);
    expect(formatDistance(2.5, "zh-Hant")).toBe("2.5英里");
    expect(formatDistance(2.5, "vi")).toBe("2,5 dặm");
  });
});


it.each(locales)("renders score widgets with the %s provider", (locale) => {
  const unscored: ScoredStore = { id: "test", name: "Goodwill", location: { lat: 32, lon: -117 }, distanceMiles: 1, score: UNSCORED };
  // The provider requires children in its props type for this non-JSX test.
  // eslint-disable-next-line react/no-children-prop
  const html = renderToStaticMarkup(createElement(NextIntlClientProvider, { locale, messages: widgetMessages(locale), onError: error => {throw error;}, timeZone: "UTC", children: createElement("div", null,
    createElement(ScoreTile, {score: testScore(75)}),
    createElement(ScoreParts, {score: testScore(75)}),
    createElement(ScoreParts, {score: unscored.score}),
    createElement(CityStoreRow, {row: cityRows([unscored], locale)[0], city: "San Diego", fromYou: false, hidden: false, hideName: false, alone: true, onToggle: () => {}}),
  ) }));
  const thrift = JSON.parse(readFileSync(`messages/thrift/${locale}.json`, "utf8"));
  expect(html).toContain(thrift.none);
  expect(html).toContain(thrift.noneNote);
  expect(html).toContain(thrift.part_ratings);
  expect(html).toContain(catalogs[locale].directions);
  expect(html).not.toMatch(/ui\.|thrift\./);
});
