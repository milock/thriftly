import { ArrowUpRight, Star } from "lucide-react";
import type { ReviewProfile } from "@/lib/review-profiles";

/** Every site that has this shop, each with its own number beside it and a way to its reviews. */
export function ReviewProfiles({ profiles, name }: { profiles: ReviewProfile[]; name: string }) {
  if (!profiles.length) return null;
  return (
    <ul data-review-profiles>
      {profiles.map(({ site, url, rating, count }) => (
        <li key={site}>
          <a href={url} target="_blank" rel="noopener noreferrer" className="group -mx-3 flex min-h-14 items-center gap-4 rounded-xl px-3 py-2 transition-colors duration-150 hover:bg-foreground/[0.05]">
            <span className="flex-1 text-[1.0625rem] font-medium">{site}</span>
            <span className="tabular flex items-center gap-1.5 text-[0.9375rem]">
              {rating && count
                ? <><Star className="size-[1em] fill-current" aria-hidden /><span className="sr-only">rated </span>{rating.toFixed(1)}<span className="text-muted-foreground"> ({count.toLocaleString("en-US")}<span className="sr-only"> reviews</span>)</span></>
                : "Photos and posts"}
            </span>
            <span className="sr-only">, {name}, opens in a new tab</span>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground rtl:-scale-x-100" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}
