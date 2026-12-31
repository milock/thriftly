/** What the dot colors mean, in words. `ring` is a numbered marker, `rest` a plain dot. `quiet` holds its place without a word. */
export function MapKey({ items, note, quiet }: { items: ["open" | "rest" | "ring", string][]; note?: string; quiet?: boolean }) {
  return (
    <figcaption className={`tabular type-support mt-3 flex min-h-[2.625rem] flex-wrap content-start gap-x-5 gap-y-0 text-muted-foreground @sm:min-h-0 ${quiet ? "invisible" : ""}`}>
      {items.map(([kind, text]) => (
        <span key={kind} className="flex items-center gap-2">
          <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${kind === "open" ? "bg-brand" : kind === "rest" ? "bg-dot" : "border border-foreground/45 bg-card"}`} />{text}
        </span>
      ))}
      {note && <span>{note}</span>}
    </figcaption>
  );
}
