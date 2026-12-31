"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import NextLink from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { findPlaces, placeHref, stateCount, type Match, type StatePlaces } from "./places";

/** Survives Back: the browser keeps this on the history entry, not in the address. */
const remember = (query: string) => window.history.replaceState({ ...window.history.state, finder: query }, "");

/**
 * Type a city or state, get links. The page already holds every link; this only finds them
 * faster. On a hub the matches float under the field. On a state page (`children`) they take
 * the place of the list below it.
 */
export function Finder({ hub, states, label, placeholder, stateHref, limit = 8, children, className }: {
  hub: string;
  states: readonly StatePlaces[];
  label: string;
  placeholder: string;
  /** What a matching state opens: its own page, or its group further down this one. */
  stateHref?: "page" | "group";
  limit?: number;
  children?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("directory");
  const locale = useLocale();
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const floats = !children;
  useEffect(() => {
    const kept: unknown = window.history.state?.finder;
    // After hydration, so the first render matches the HTML. A floating list stays shut until the field is used again.
    if (typeof kept === "string" && kept) { const wait = setTimeout(() => setQuery(kept), 0); return () => clearTimeout(wait); }
  }, []);

  const typed = query.trim();
  const found = typed ? findPlaces(states, typed).filter(match => match.place || stateHref) : [];
  const shown = found.slice(0, limit), more = found.length - shown.length;
  const visible = !!typed && (open || !floats);

  const change = (value: string) => { setQuery(value); setOpen(true); remember(value); };
  const move = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === "Escape" && query) { event.preventDefault(); change(""); box.current?.querySelector("input")?.focus(); return; }
    if (!visible || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    const stops = [...box.current!.querySelectorAll<HTMLElement>("input, [data-match]")];
    const next = stops[stops.indexOf(document.activeElement as HTMLElement) + (event.key === "ArrowDown" ? 1 : -1)];
    if (next) { event.preventDefault(); next.focus(); }
  };

  const none = t.rich("findNone", { query: () => <bdi className="font-medium">{typed}</bdi> });
  const results = visible && (
    // Safari gives a pressed link no focus, which would close the list before the click lands. So a press leaves focus in the field.
    <div onMouseDown={event => event.preventDefault()} className={floats ? "surface-raised absolute inset-x-0 top-full z-20 mt-2 p-2" : "mt-2"}>
      {shown.length > 0 && <ul>{shown.map((match, i) => <li key={`${match.state.code} ${match.place?.[0] ?? ""}`} className={cn(!floats && "border-b border-border")}><Result {...{ match, hub, locale, stateHref, floats }} first={!i} onGroup={() => setOpen(false)} /></li>)}</ul>}
      {more > 0 && <p className="type-support px-2 py-2 text-muted-foreground">{t("findMore", { count: formatCount(more, locale) })}</p>}
      {!found.length && (
        <div className="type-support px-2 py-2">
          <p className="wrap-anywhere">{none}</p>
          <Link href={hub === "thrift-stores" ? "/search" : `/search?brands=${hub}`} prefetch={false} data-match className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t("findAnywhere")}</Link>
        </div>
      )}
    </div>
  );

  return (
    <form
      ref={box}
      role="search"
      aria-label={label}
      className={cn("group/finder", className)}
      onKeyDown={move}
      onSubmit={event => { event.preventDefault(); if (visible) box.current?.querySelector<HTMLElement>("[data-match]")?.click(); }}
      onFocus={() => setOpen(true)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    >
      <div className="relative scroll-mt-20">
        <label htmlFor={id} className="font-medium">{label}</label>
        <div className="relative mt-2">
          <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground" />
          <Input id={id} type="search" value={query} onChange={event => change(event.target.value)} placeholder={placeholder} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" className="h-12 ps-10.5 pe-12 [&::-webkit-search-cancel-button]:hidden" />
          {query && <button type="button" onClick={() => { change(""); box.current?.querySelector("input")?.focus(); }} aria-label={t("findClear")} className="press absolute inset-y-0.5 end-0.5 grid w-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground"><X aria-hidden className="size-4.5" /></button>}
        </div>
        {floats && results}
      </div>
      <p role="status" className="sr-only">{!visible ? "" : found.length ? t("findResults", { n: found.length, count: formatCount(found.length, locale) }) : none}</p>
      {!floats && results}
      {children && <div hidden={visible}>{children}</div>}
    </form>
  );
}

/** Opens a state's row before the router scrolls to it, and moves focus there once the list has closed. */
function openState(slug: string) {
  const row = document.getElementById(slug)?.closest("details");
  if (!row) return;
  row.open = true;
  setTimeout(() => row.querySelector("summary")?.focus({ preventScroll: true }), 50);
}

function Result({ match: { state, place }, hub, locale, stateHref, floats, first, onGroup }: { match: Match; hub: string; locale: string; stateHref?: "page" | "group"; floats: boolean; first: boolean; onGroup: () => void }) {
  const t = useTranslations("ui");
  const count = place ? place[1] : stateCount(state).count;
  const className = cn("group flex min-h-11 items-center justify-between gap-4 px-2 py-2 active:bg-track", floats ? "rounded-md hover:bg-accent focus-visible:-outline-offset-2" : "-mx-2",
    // The one Enter opens, while the field has focus.
    first && "group-has-[input:focus]/finder:bg-accent");
  const body = <>
    <span className="min-w-0 truncate"><bdi className={place ? "font-medium group-hover:underline" : "font-semibold group-hover:underline"}>{place ? `${place[0]}, ${state.code}` : state.name}</bdi></span>
    <span className="tabular type-support shrink-0 text-muted-foreground">{t("mapStores", { n: count, count: formatCount(count, locale) })}</span>
  </>;
  const props = { "data-match": true, className };
  if (!place) return stateHref === "page"
    ? <Link href={`/${hub}/state/${state.slug}`} prefetch={false} {...props}>{body}</Link>
    // The router's link, because Back to an address the browser made by itself shows the wrong page.
    : <NextLink href={`#${state.slug}`} prefetch={false} {...props} onClick={() => { onGroup(); openState(state.slug); }}>{body}</NextLink>;
  const { href, store } = placeHref(place, state.code, hub);
  return store ? <a href={href} {...props}>{body}</a> : <Link href={href} prefetch={false} {...props}>{body}</Link>;
}
