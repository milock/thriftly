import { Store } from "lucide-react";
import { cn } from "@/lib/utils";

/** Says in words that a shop is independent. Ink, not green: green means open. */
export function LocalMark({ children, className }: { children: string; className?: string }) {
  return <p data-local className={cn("flex items-center gap-1.5 font-medium", className)}><Store className="size-[1.1em] shrink-0" aria-hidden />{children}</p>;
}
