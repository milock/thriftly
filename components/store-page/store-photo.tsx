"use client";

import { useEffect, useRef, useState } from "react";
import { PHOTO_SIZE } from "@/lib/store-photo";
import { cn } from "@/lib/utils";

/**
 * A store's photo (lib/store-photo.ts). Without one, or when it fails to load, `fallback` takes
 * the same space, or a plain box does: nothing moves and no broken picture shows.
 */
export function StorePhoto({ src, alt, size = "small", priority, fallback, className }: {
  src?: string | null; alt: string; size?: keyof typeof PHOTO_SIZE; priority?: boolean; fallback?: React.ReactNode; className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  // The photo can fail before the page is interactive, when no error handler is listening yet.
  useEffect(() => { if (image.current?.complete && image.current.naturalWidth === 0) setFailed(true); }, []);
  // The inner line keeps a pale sky or a white logo from melting into the page.
  const box = cn("relative w-full overflow-hidden rounded-2xl bg-muted outline outline-1 -outline-offset-1 outline-foreground/10", size === "large" ? "aspect-[8/5]" : "aspect-[4/3]", className);
  if (failed || !src) return <div data-photo="none" aria-hidden={!fallback || undefined} className={box}>{fallback}</div>;
  return (
    // Already the right size and format, so there is nothing for next/image to do.
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={image} data-photo="shown" src={src} width={PHOTO_SIZE[size].width} height={PHOTO_SIZE[size].height} alt={alt} loading={priority ? undefined : "lazy"} fetchPriority={priority ? "high" : undefined} onError={() => setFailed(true)} className={cn(box, "object-cover text-transparent")} />
  );
}
