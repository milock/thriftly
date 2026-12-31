import type { ReactNode } from "react";
import { ChevronDown, Navigation, Store } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LOCAL_CITY, localShops } from "./data";
import type { StatePlaces } from "./places";
import { ShareBar, StateCount } from "./state-row";
import { StoreRows } from "./store-rows";
import { COLUMNS } from "./styles";

/** Where this page sits. The last step is the page itself. */
export function Crumbs({ steps, here }: { steps: [href: string, name: string][]; here: string }) {
  const p = useTranslations("pages");
  return (
    <nav aria-label={p("breadcrumb")} className="type-support -my-2 text-muted-foreground">
      <ol className="flex flex-wrap items-center">
        {steps.map(([href, name]) => (
          <li key={href} className="flex items-center"><Link href={href} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline">{name}</Link><span aria-hidden className="px-2">/</span></li>
        ))}
        <li aria-current="page" className="text-foreground"><bdi>{here}</bdi></li>
      </ol>
    </nav>
  );
}

/** The page's one main action: the search, already set to this chain. */
export function NearMe({ hub, children, variant = "brand", className }: { hub: string; children: ReactNode; variant?: "brand" | "outline"; className?: string }) {
  return <Link href={hub === "thrift-stores" ? "/search" : `/search?brands=${hub}`} prefetch={false} className={cn(buttonVariants({ variant, size: "lg" }), "max-sm:w-full", className)}><Navigation aria-hidden />{children}</Link>;
}

export function Section({ title, note, children, className }: { title: ReactNode; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("section-gap", className)}>
      <h2 className="type-section">{title}</h2>
      {note && <p className="type-support mt-1 max-w-[68ch] text-muted-foreground">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Links with a number of stores, in as many columns as fit. */
export function CountLinks({ links, className }: { links: { href: string; name: string; count: number }[]; className?: string }) {
  const locale = useLocale();
  const t = useTranslations("ui");
  return (
    <ul className={cn("grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {links.map(({ href, name, count }) => (
        <li key={href} className="group relative flex min-h-12 flex-wrap items-center gap-x-3 border-b border-border py-2 active:bg-track">
          <Link href={href} prefetch={false} className="flex-[1_1_min-content] font-medium underline-offset-4 after:absolute after:inset-0 group-hover:underline"><bdi>{name}</bdi></Link>
          <span className="tabular type-support shrink-0 text-muted-foreground">{t("mapStores", { n: count, count: formatCount(count, locale) })}</span>
        </li>
      ))}
    </ul>
  );
}

/** A long secondary list behind its own heading. Closed or not, every link is in the HTML. */
export function Fold({ title, open, note, children }: { title: string; open?: boolean; note?: string; children: ReactNode }) {
  return (
    <details open={open} className="section-gap group/fold">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 border-b border-border py-2 active:bg-track [&::-webkit-details-marker]:hidden">
        <h2 className="type-section flex-1">{title}</h2>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform duration-base group-open/fold:rotate-180" />
      </summary>
      {note && <p className="type-support mt-3 text-muted-foreground">{note}</p>}
      <div className="mt-2">{children}</div>
    </details>
  );
}

/** Explanations, closed. They stay in the HTML, so a search engine or find-in-page still reaches them. */
export function Questions({ items }: { items: { question: string; answer: ReactNode }[] }) {
  const t = useTranslations("directory");
  return (
    <Section title={t("questions")}>
      <div className="border-t border-border">
        {items.map(({ question, answer }) => (
          <details key={question} className="group border-b border-border">
            <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium active:bg-track [&::-webkit-details-marker]:hidden">
              {question}<ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform duration-base group-open:rotate-180" />
            </summary>
            <div className="type-body max-w-[68ch] space-y-2 pb-5 text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4">{answer}</div>
          </details>
        ))}
      </div>
    </Section>
  );
}

/**
 * Shops that belong to no chain. By name where someone is looking at every store or at their
 * state; on a chain's own page (`brief`) as a way in, so five pages do not repeat one list.
 */
export function LocalShops({ limit = 4, brief }: { limit?: number; brief?: boolean }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  const shops = localShops();
  if (!shops.length) return null;
  const intro = t("localIntro", { n: shops.length, count: formatCount(shops.length, locale), city: LOCAL_CITY.city });
  if (brief) return (
    <section className="section-gap surface flex flex-wrap items-center justify-between gap-x-8 gap-y-4 p-5 sm:p-6">
      <div>
        <h2 className="type-section flex items-center gap-2.5"><Store aria-hidden className="size-5" />{t("localShops")}</h2>
        <p className="type-body mt-1 text-muted-foreground">{intro}</p>
      </div>
      <Link href={`/independent-thrift-stores/${LOCAL_CITY.slug}`} prefetch={false} className={cn(buttonVariants({ variant: "outline" }), "h-auto min-h-11 py-2 whitespace-normal max-sm:w-full")}>{t("localAll", { city: LOCAL_CITY.city })}</Link>
    </section>
  );
  return (
    <Section title={t("localShops")} note={intro}>
      <StoreRows stores={shops.slice(0, limit)} lead="name" className="grid grid-cols-1 gap-x-10 border-t border-border lg:grid-cols-2" />
      <Link href={`/independent-thrift-stores/${LOCAL_CITY.slug}`} prefetch={false} className={cn(buttonVariants({ variant: "outline" }), "mt-5 h-auto min-h-11 py-2 whitespace-normal")}>{t("localAll", { city: LOCAL_CITY.city })}</Link>
    </Section>
  );
}

/** States that have their own page, down each column from A to Z. */
export function CountedStates({ states }: { states: readonly StatePlaces[] }) {
  const most = Math.max(1, ...states.map(state => state.count));
  return (
    <ul className={COLUMNS}>
      {states.map(state => (
        <li key={state.code} className="group relative flex min-h-12 break-inside-avoid items-center gap-2 border-b border-border py-2 active:bg-track">
          <Link href={`/goodwill/state/${state.slug}`} prefetch={false} className="min-w-0 flex-1 leading-snug font-medium underline-offset-4 after:absolute after:inset-0 group-hover:underline"><bdi>{state.name}</bdi></Link>
          <ShareBar share={state.count / most} className="max-lg:hidden" />
          <StateCount state={state} />
        </li>
      ))}
    </ul>
  );
}
