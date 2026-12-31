"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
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
  const [leaving, startLeaving] = useTransition();
  const open = ({ lat, lon }: LatLng) => startLeaving(() => router.push(`/search?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`));
  return (
    <div data-home-search aria-busy={leaving} className={className}>
      <LocationSearch
        onLocate={open}
        className={cn(
          "grid! grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1",
          "[&>div]:relative [&_input]:h-14 [&_input]:border-foreground/35 [&_input]:text-[1.0625rem] [&_[role=option]]:text-[0.9375rem]",
          "[&>[type=submit]]:h-14 [&>[type=submit]]:w-auto [&>[type=submit]]:min-w-24 [&>[type=submit]]:px-5 [&>[type=submit]]:text-base [&>[type=submit]]:bg-brand [&>[type=submit]]:text-brand-foreground [&>[type=submit]]:hover:bg-brand/90",
          // On the smallest phones the button gives its room to the field.
          "max-[22rem]:[&_input]:text-base max-[22rem]:[&>[type=submit]]:min-w-0 max-[22rem]:[&>[type=submit]]:px-3",
          "[&>[type=submit]_span]:inline [&>[type=submit]_svg:not(.animate-spin)]:hidden",
          "[&>[type=button]]:col-span-full [&>[type=button]]:-ms-2 [&>[type=button]]:w-auto [&>[type=button]]:gap-2 [&>[type=button]]:justify-self-start [&>[type=button]]:border-transparent [&>[type=button]]:bg-transparent [&>[type=button]]:px-2 [&>[type=button]]:text-[0.9375rem] [&>[type=button]]:after:content-[attr(title)]",
        )}
      />
      <p role="status" className="sr-only">{leaving ? t("searchNearby") : ""}</p>
    </div>
  );
}
