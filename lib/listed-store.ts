import type { ListedStore } from "@/lib/enriched-store";
import { toStateAbbr } from "@/lib/us-states";

/** The listing often repeats the city after a dash. The address says it already. */
export const shortName = ({ name, city }: Pick<ListedStore, "name" | "city">) => city && new RegExp(`\\s[-–]\\s${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`).test(name) ? name.slice(0, -city.length - 3) : name;
export const fullAddress = (store: ListedStore) => [store.street, store.city, [toStateAbbr(store.region) ?? store.region, store.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
/** A shop that is not trading. Its page stays for people who look it up, but never in search results. */
export const closure = (store: ListedStore) => store.status === "closed_forever" ? "for good" : store.status === "temporarily_closed" ? "for now" : null;
/** "Livingston Street" from "258 Livingston Street, Suite 2": what people call the branch. A street that starts with its number, such as "5th Ave", stays whole. */
export const streetName = (street?: string) => street?.replace(/^\d+(?:-\d+|(?:\s*-\s*)?[A-Za-z](?=\s))?(?:\s+-)?\s+/, "").replace(/,?\s+(?:(?:ste|suites?|unit|apt|bldg)\b\.?|#).*$/i, "") ?? "";
