"use client";

import { useEffect, useRef, useTransition } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { LocationSearch } from "@/components/location-search";
import { useRouter } from "@/i18n/navigation";
import type { LatLng } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The search page's own location field, at the size of a page's main action. Choosing a
 * place opens the results for it. The classes reach into LocationSearch by element, not by
 * its class names: a tall field, a green "Search" in words, and "Use my location" spelled
 * out on its own line instead of as an icon.
 */
export function HomeSearch({ className }: { className?: string }) {
  const t = useTranslations("ui");
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [leaving, startLeaving] = useTransition();
  const open = ({ lat, lon }: LatLng) => startLeaving(() => router.push(`/search?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`));
  // On a slow phone people type before the page is ready. React does not know that text, so
  // Search would do nothing: clear the field as React sees it, then type the text again.
  useEffect(() => {
    const field = root.current?.querySelector("input"), typed = field?.value;
    if (!field || !typed) return;
    const typing = document.activeElement === field;
    field.value = "";
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, typed);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    // Someone who already left the field should not get its suggestions opened over the page.
    if (!typing) field.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  }, []);
  return (
    <div ref={root} data-home-search aria-busy={leaving} className={cn("relative max-w-[26rem]", className)}>
      <LocationSearch
        onLocate={open}
        className={cn(
          // The button drops under the field when the field would get too short to read, as on the smallest phones or with large text.
          "flex-wrap [&>div]:flex-[999_1_13rem] [&>[type=submit]]:flex-[1_0_auto]",
          "[&_input]:h-14 [&_input]:border-foreground/50 [&_input]:text-[1.0625rem] [&_input]:text-ellipsis",
          // "Use my location" always starts a line of its own, so the status below can stand in for it.
          "after:order-1 after:basis-full [&>[type=button]]:order-2 [&>[type=button]]:-mt-3",
          // The suggestions are as wide as the form, and cover an older error instead of lying under it.
          "[&_[role=listbox]]:top-[3.875rem] [&_[role=option]]:text-[0.9375rem] [&:has([aria-expanded=true])>[role=alert]]:hidden",
          "[&>[type=submit]]:h-14 [&>[type=submit]]:w-auto [&>[type=submit]]:min-w-24 [&>[type=submit]]:px-5 [&>[type=submit]]:text-base [&>[type=submit]]:bg-brand [&>[type=submit]]:text-brand-foreground [&>[type=submit]]:hover:bg-brand/90",
          "[&>[type=submit]_span]:inline [&>[type=submit]_svg:not(.animate-spin)]:hidden",
          "[&>[type=button]]:-ms-2 [&>[type=button]]:h-auto [&>[type=button]]:min-h-11 [&>[type=button]]:w-auto [&>[type=button]]:max-w-full [&>[type=button]]:shrink [&>[type=button]]:gap-2 [&>[type=button]]:border-transparent [&>[type=button]]:bg-transparent [&>[type=button]]:px-2 [&>[type=button]]:text-start [&>[type=button]]:text-[0.9375rem] [&>[type=button]]:whitespace-normal [&>[type=button]]:after:content-[attr(title)]",
          // While the results load, the status below takes the place of "Use my location".
          leaving && "[&>[type=button]]:pointer-events-none [&>[type=button]]:opacity-0 [&>[type=submit]]:pointer-events-none [&>[type=submit]]:opacity-60",
        )}
      />
      <p role="status" className="pointer-events-none absolute start-0 bottom-0 flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium">{leaving && <><LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden />{t("searchNearby")}</>}</p>
    </div>
  );
}
