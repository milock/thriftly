import { formatCount } from "@/lib/format";

/**
 * What reviews mention, as wide bars with the words inside: red for what comes up most, on to
 * yellow. Every fill is light enough for dark words in both themes. Google gives the phrases in
 * English on every page.
 */
export function TopicBars({ topics, label, locale, mentions }: { topics: [topic: string, count: number][]; label: string; locale: string; mentions: (count: number) => string }) {
  const most = topics[0][1];
  return (
    <ul aria-label={label} data-topics className="mt-5 space-y-1.5">
      {topics.map(([topic, count], i) => (
        <li key={topic} className="flex items-center gap-3">
          <span className="flex min-h-12 min-w-fit items-center rounded-xl px-4 text-lg font-semibold tracking-tight text-neutral-950 sm:min-h-14 sm:text-xl" style={{ width: `${count / most * 88}%`, backgroundColor: `oklch(${(0.68 + 0.18 * i / Math.max(1, topics.length - 1)).toFixed(3)} 0.17 ${Math.round(28 + 62 * i / Math.max(1, topics.length - 1))})` }}><bdi lang="en">{topic[0].toUpperCase() + topic.slice(1)}</bdi></span>
          <span className="tabular shrink-0 text-lg"><span aria-hidden>{formatCount(count, locale)}</span><span className="sr-only">{mentions(count)}</span></span>
        </li>
      ))}
    </ul>
  );
}

/** How many ratings gave each number of stars. */
export function StarBars({ stars, label, locale, name }: { stars: [star: number, count: number][]; label: string; locale: string; name: (star: number) => string }) {
  const most = Math.max(...stars.map(([, count]) => count));
  return (
    <table className="w-full border-collapse text-[0.9375rem]">
      <caption className="sr-only">{label}</caption>
      <tbody>
        {stars.map(([star, count]) => (
          <tr key={star}>
            <th scope="row" className="w-px py-1 pe-3 text-start font-normal whitespace-nowrap">{name(star)}</th>
            <td aria-hidden className="py-1"><div className="h-3 rounded-full bg-foreground/[0.08]"><div className={count ? "h-full min-w-1.5 rounded-full bg-amber-400" : "hidden"} style={{ width: `${count / most * 100}%` }} /></div></td>
            <td className="tabular w-px py-1 ps-3 text-end whitespace-nowrap">{formatCount(count, locale)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
