"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { sizedPhoto, usablePhoto } from "./photo-link";

/**
 * A shop's photo from its Google listing. The links stop working after about a month, so a
 * photo that is missing or fails to load leaves `fallback`, or the shop's street, in the same
 * space: nothing moves and no broken picture shows. Until scripts run, a failed photo covers
 * itself with the street, because browsers draw ::after on an image only when it is broken.
 */
export function StorePhoto({ src, alt, street, widths, sizes, priority, fallback, className }: {
  src?: string; alt: string; street?: string; widths: number[]; sizes: string; priority?: boolean; fallback?: React.ReactNode; className?: string;
}) {
  const photo = usablePhoto(src);
  const [failed, setFailed] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  // The photo can fail before the page is interactive, when no error handler is listening yet.
  useEffect(() => { if (image.current?.complete && image.current.naturalWidth === 0) setFailed(true); }, []);
  // The inner line keeps a pale sky or a white logo from melting into the page.
  const box = cn("relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-muted outline outline-1 -outline-offset-1 outline-foreground/10", className);
  if (failed || !photo) return (
    <div data-photo="none" aria-hidden className={cn(box, !fallback && "@container flex items-end p-[1.125rem]")}>
      {fallback ?? <span className="text-balance text-[clamp(0.9375rem,9cqw,3rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground/60">{street}</span>}
    </div>
  );
  const at = (width: number) => sizedPhoto(photo, width, Math.round(width * 0.75));
  const middle = widths[Math.min(1, widths.length - 1)];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={image} data-photo="shown" data-street={street} src={at(middle)} srcSet={widths.map(width => `${at(width)} ${width}w`).join(", ")} sizes={sizes} width={middle} height={Math.round(middle * 0.75)} alt={alt} loading={priority ? undefined : "lazy"} fetchPriority={priority ? "high" : undefined} referrerPolicy="no-referrer" onError={() => setFailed(true)}
      className={cn(box, "object-cover text-transparent after:absolute after:inset-0 after:flex after:items-end after:bg-muted after:p-[1.125rem] after:content-[attr(data-street)]",
        fallback ? "after:text-[1.0625rem] after:text-muted-foreground" : "@container after:text-[clamp(0.9375rem,9cqw,3rem)] after:font-semibold after:leading-[1.05] after:tracking-[-0.02em] after:text-foreground/60")} />
  );
}
