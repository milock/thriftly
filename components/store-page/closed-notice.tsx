import { CircleSlash, PauseCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Takes the place of the opening hours when a shop is not trading. Closed for good is a solid
 * block, closed for now an outlined one, and both say it in words, so color is never the only sign.
 */
export function ClosedNotice({ forGood, hasPhone, hasNearby, className }: { forGood: boolean; hasPhone: boolean; hasNearby: boolean; className?: string }) {
  const Icon = forGood ? CircleSlash : PauseCircle;
  return (
    <div data-closed={forGood ? "for-good" : "for-now"} className={cn("flex max-w-md items-start gap-3 rounded-xl px-4 py-3.5", forGood ? "bg-foreground text-background" : "border-2 border-dashed border-foreground/30", className)}>
      <Icon className="mt-0.5 size-6 shrink-0" aria-hidden />
      <div>
        <p className="text-xl font-semibold leading-7 tracking-[-0.015em]">{forGood ? "Permanently closed" : "Temporarily closed"}</p>
        <p className="text-[0.9375rem] leading-snug">{forGood
          ? hasNearby ? "This store is no longer in business here. The ones below are open." : "This store is no longer in business here."
          : hasPhone ? "No reopening date is listed. Call before you go." : "No reopening date is listed."}</p>
      </div>
    </div>
  );
}
