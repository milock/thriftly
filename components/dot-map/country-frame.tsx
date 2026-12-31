import type { ReactNode } from "react";
import { COUNTRY, INSETS } from "@/lib/dot-map";

/** The country's drawing area, with the two insets marked. */
export function CountryFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div dir="ltr" className="relative">
      <svg role="img" aria-label={label} viewBox={`0 0 ${COUNTRY.width} ${COUNTRY.height}`} className="map-dots block h-auto w-full">{children}</svg>
      {INSETS.map(({ code, x, y, width, height }) => (
        <span key={code} aria-hidden className="absolute border-t border-border text-[0.8125rem] leading-none text-muted-foreground" style={{ left: `${x / COUNTRY.width * 100}%`, top: `${y / COUNTRY.height * 100}%`, width: `${width / COUNTRY.width * 100}%`, height: `${height / COUNTRY.height * 100}%` }}><span className="absolute bottom-full pb-1">{code}</span></span>
      ))}
    </div>
  );
}
