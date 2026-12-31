import type {ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';

/** One closed answer in a list of them. Native, so it works without scripts and find-in-page opens it. */
export function Detail({title, children}: {title: string; children: ReactNode}) {
  return (
    <details className="group border-b border-border last:border-b-0">
      <summary className="press flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-3 type-row hover:text-muted-foreground active:scale-100! [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform duration-base ease-out group-open:rotate-180" />
      </summary>
      <div className="max-w-[64ch] space-y-4 pt-1 pb-7 type-body text-muted-foreground">{children}</div>
    </details>
  );
}
