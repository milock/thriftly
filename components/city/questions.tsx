import {ChevronDown} from 'lucide-react';
import type {ReactNode} from 'react';

/** Explanations, closed, after the list. The answers stay in the page. */
export function Questions({title, items}: {title?: string; items: {q: string; a: ReactNode}[]}) {
  return (
    <section className={title ? "section-gap lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-x-12" : "section-gap"}>
      {title && <h2 className="type-section">{title}</h2>}
      <div className={title ? "border-t border-border max-lg:mt-3" : "border-t border-border"}>
        {items.map(({q, a}) => (
          <details key={q} className="group border-b border-border">
            <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium [&::-webkit-details-marker]:hidden"><h3>{q}</h3><ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-base group-open:rotate-180" aria-hidden /></summary>
            <div className="max-w-[68ch] space-y-2 pb-5 text-[0.9375rem] leading-relaxed text-muted-foreground group-open:animate-in group-open:fade-in-0 group-open:duration-base [&_a]:underline [&_a]:decoration-border [&_a]:underline-offset-4 [&_a:hover]:decoration-current">{a}</div>
          </details>
        ))}
      </div>
    </section>
  );
}
