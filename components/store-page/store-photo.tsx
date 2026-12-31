"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Google's photo links take the size at the end of the address. */
const sized = (url: string, width: number, ratio: number) => url.replace(/=[^=/]*$/, `=w${width}-h${Math.round(width / ratio)}-k-no`);

/**
 * A shop's photo from its Google listing. The links stop working after about a month, so a
 * photo that is missing or fails to load leaves the shop's street in the same space: nothing
 * moves and no broken picture shows.
 */
export function StorePhoto({ src, alt, street, widths, sizes, priority, className }: {
  src?: string; alt: string; street?: string; widths: number[]; sizes: string; priority?: boolean; className?: string;
}) {
  const [failed, setFailed] = useState(!src);
  const image = useRef<HTMLImageElement>(null);
  // The photo can fail before the page is interactive, when no error handler is listening yet.
  useEffect(() => { if (image.current?.complete && image.current.naturalWidth === 0) setFailed(true); }, []);
  const box = cn("aspect-[4/3] w-full overflow-hidden rounded-2xl bg-muted", className);
  if (failed || !src) return (
    <div data-photo="none" aria-hidden className={cn(box, "@container flex items-end p-[6%]")}>
      <span className="text-balance text-[clamp(1.125rem,9cqw,3rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground/60">{street}</span>
    </div>
  );
  const middle = widths[Math.min(1, widths.length - 1)];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={image} data-photo="shown" src={sized(src, middle, 4 / 3)} srcSet={widths.map(width => `${sized(src, width, 4 / 3)} ${width}w`).join(", ")} sizes={sizes} width={middle} height={Math.round(middle * 0.75)} alt={alt} loading={priority ? undefined : "lazy"} fetchPriority={priority ? "high" : undefined} referrerPolicy="no-referrer" onError={() => setFailed(true)} className={cn(box, "object-cover")} />
  );
}
