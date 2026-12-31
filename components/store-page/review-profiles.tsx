import type { ReviewProfile } from "@/lib/review-profiles";

/** Every site that has this shop, in one quiet line. Each keeps its own number beside its name. */
export function ReviewProfiles({ profiles, name }: { profiles: ReviewProfile[]; name: string }) {
  if (!profiles.length) return null;
  return (
    <ul data-review-profiles className="flex flex-wrap gap-x-5 text-[0.9375rem] text-muted-foreground">
      {profiles.map(({ site, url, rating, count }) => (
        <li key={site}>
          <a data-store-reviews href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground">
            <span className="underline decoration-foreground/25 underline-offset-4">{site}</span>
            {!!rating && !!count && <span className="tabular"><span className="sr-only">rated </span>{rating.toFixed(1)} ({count.toLocaleString("en-US")}<span className="sr-only"> reviews</span>)</span>}
            <span className="sr-only">, {name}, opens in a new tab</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
