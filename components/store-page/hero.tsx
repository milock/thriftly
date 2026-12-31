import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Navigation, Phone } from "lucide-react";
import { formatPhone, telUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

// The top of every store page, whichever database the store comes from. Each part is optional
// and leaves no gap, so a listing with only a name and an address still looks finished.

/** What opens the page. `media` is a photo, leads on a phone and centers the text beside it. `side` follows the buttons on a phone. On a desktop it starts level with the name. */
export function StoreHero({ media, side, children }: { media?: ReactNode; side?: ReactNode; children: ReactNode }) {
  return (
    <div className={cn("grid gap-x-12 gap-y-7", (media || side) && "lg:grid-cols-2", side ? "items-start" : "items-center")}>
      {media}
      <div className="min-w-0">{children}</div>
      {side}
    </div>
  );
}

/**
 * The page's h1. A chain has many shops with one name, so `place` adds the street people know
 * it by, at the same size. The full address is on its own line below.
 */
export function StoreHeading({ name, place, gone }: { name: string; place?: string; gone?: boolean }) {
  const longest = Math.max(name.length, place?.length ?? 0);
  return (
    <h1 className={cn(gone && "text-muted-foreground", "text-balance font-semibold tracking-[-0.03em] [overflow-wrap:anywhere]", longest > 40 ? "text-[1.75rem] leading-[1.1] sm:text-4xl sm:leading-[1.1]" : "text-[2.25rem] leading-[1.05] sm:text-5xl sm:leading-[1.02]", longest <= (place ? 18 : 34) && "lg:text-[3.5rem] lg:leading-none lg:tracking-[-0.04em]")}>
      {place ? <><bdi>{name}</bdi> <span className="block"><bdi dir="ltr">{place}</bdi></span></> : name}
    </h1>
  );
}

// As wide as its words, so two buttons part before either wraps. Words wider than the screen wrap.
const BUTTON = "press inline-flex min-h-12 min-w-fit items-center justify-center gap-2 rounded-lg py-2 text-center font-medium";
const MAIN = `${BUTTON} bg-foreground px-6 text-background hover:bg-foreground/90 active:bg-foreground/80 max-sm:flex-1`;

/** Directions and Call. A shop that is not trading gets the way to its neighbors instead of directions. */
export function StoreActions({ closed, directions, phone, hasNearby, className }: { closed?: boolean; directions: string; phone?: string; hasNearby: boolean; className?: string }) {
  const t = useTranslations("ui");
  const page = useTranslations("store");
  if (closed && !hasNearby && !phone) return null;
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {closed ? hasNearby && <a href="#nearby" className={MAIN}>{page("seeOpenNearby")}</a>
        : <a href={directions} target="_blank" rel="noopener noreferrer" className={MAIN}><Navigation className="size-4 shrink-0" aria-hidden />{t("directions")}</a>}
      {phone && <a data-store-phone href={telUrl(phone)} className={`${BUTTON} bg-foreground/[0.07] px-4 hover:bg-foreground/[0.11] active:bg-foreground/[0.15] sm:px-5 max-sm:flex-1`}><Phone className="size-4 shrink-0" aria-hidden /><span className="sr-only">{t("call")} </span><bdi dir="ltr" className="whitespace-nowrap">{formatPhone(phone)}</bdi></a>}
    </div>
  );
}

export function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return <section className={className}><h2 className="text-2xl font-semibold tracking-tight">{title}</h2>{children}</section>;
}
