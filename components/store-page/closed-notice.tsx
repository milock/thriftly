import { CircleSlash, TriangleAlert } from "lucide-react";
import type { Closure } from "@/lib/store-closures";
import { cn } from "@/lib/utils";

/**
 * Runs across the whole page, above everything about the shop, when it is not trading. Red is
 * closed for good and yellow is closed for now. The words say it too, so color is never the only sign.
 */
export function ClosedNotice({ closure, title, note }: { closure: Closure; title: string; note: string }) {
  const gone = closure === "permanent";
  const Icon = gone ? CircleSlash : TriangleAlert;
  return (
    <div data-closure={closure} className={gone ? "bg-red-700 text-white" : "bg-amber-300 text-neutral-950"}>
      <div className="site-gutter mx-auto flex max-w-5xl items-center gap-4 py-5 sm:gap-6 sm:py-8">
        <Icon className={cn("size-9 shrink-0 sm:size-14", gone && "rtl:-scale-x-100")} strokeWidth={1.75} aria-hidden />
        <div className="min-w-0">
          <p className="text-balance [overflow-wrap:anywhere] text-2xl font-semibold leading-tight tracking-[-0.025em] sm:text-4xl">{title}</p>
          <p className="mt-1 text-pretty text-[0.9375rem] leading-snug sm:text-lg">{note}</p>
        </div>
      </div>
    </div>
  );
}
