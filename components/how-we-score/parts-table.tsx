import type {ReactNode} from 'react';

/**
 * The worked example in numbers. Where the card is too narrow for three columns, which happens on
 * phones with enlarged text, each part stacks and says its own labels. Changing `display` makes
 * some browsers forget that this is a table, so the roles are written out.
 */
export function PartsTable({caption, columns, rows, total, number}: {
  caption: string;
  columns: [part: string, level: string, points: string];
  rows: {name: string; value: string; level: string; points: ReactNode}[];
  total: {name: string; note: string; points: string};
  number: (value: number) => string;
}) {
  const cell = 'py-3 ps-3 text-end @max-[13rem]:block @max-[13rem]:py-0 @max-[13rem]:ps-6 @max-[13rem]:text-start @max-[13rem]:last:pb-3';
  const label = (text: string) => <span aria-hidden className="hidden text-muted-foreground @max-[13rem]:inline">{text} </span>;
  return (
    <div className="@container min-w-0">
      <table role="table" className="w-full text-start tabular @max-[13rem]:block">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup" className="type-support text-muted-foreground @max-[13rem]:sr-only">
          <tr role="row">
            {columns.map((column, i) => <th key={column} role="columnheader" scope="col" className={i ? 'ps-3 pb-2 text-end font-normal' : 'pb-2 text-start font-normal'}>{column}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup" className="@max-[13rem]:block">
          {rows.map((row, i) => (
            <tr key={row.name} role="row" className="border-t border-border align-top @max-[13rem]:block">
              <th role="rowheader" scope="row" className="py-3 text-start font-normal @max-[13rem]:block @max-[13rem]:pb-1">
                <span className="flex gap-3">
                  <span aria-hidden className="w-3 shrink-0 text-muted-foreground">{number(i + 1)}</span>
                  <span className="min-w-0 wrap-break-word">
                    <span className="block font-medium">{row.name}</span>
                    <span className="block type-support text-muted-foreground">{row.value}</span>
                  </span>
                </span>
              </th>
              <td role="cell" className={cell}>{label(columns[1])}{row.level}</td>
              <td role="cell" className={cell}>{label(columns[2])}{row.points}</td>
            </tr>
          ))}
        </tbody>
        <tfoot role="rowgroup" className="@max-[13rem]:block">
          <tr role="row" className="border-t border-foreground align-top @max-[13rem]:block">
            <th role="rowheader" scope="row" colSpan={2} className="pt-3 text-start font-semibold @max-[13rem]:block">
              {total.name}
              <span className="block type-support font-normal text-muted-foreground">{total.note}</span>
            </th>
            <td role="cell" className="ps-3 pt-3 text-end font-semibold @max-[13rem]:block @max-[13rem]:pt-1 @max-[13rem]:ps-0 @max-[13rem]:text-start">{total.points}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
