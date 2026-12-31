"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

let played = false;

/** The country lights once a visit. Coming back to the page finds it lit. */
export function HomeSweep({ className, children }: { className?: string; children: React.ReactNode }) {
  const [still] = useState(() => played);
  useEffect(() => () => { played = true; }, []);
  return <div className={cn(className, still && "[&_.map-light]:animate-none!")}>{children}</div>;
}
