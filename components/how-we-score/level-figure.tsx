import {scoreColor} from '@/lib/score-color';
import type {MeasuredPart} from '@/lib/score-parts';

/**
 * One store's score, drawn to scale. A column's width is the most points its part can give and
 * its height is the store's level on it, so the filled area is the points it earns. Leveled out,
 * the fill stands at the score: the line. The table beside it says the same in numbers.
 */
export function LevelFigure({parts, total, label, number}: {
  parts: readonly MeasuredPart[]; total: number; label: string; number: (value: number) => string;
}) {
  const color = scoreColor(total);
  return (
    <div role="img" aria-label={label} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 text-muted-foreground tabular">
      <div className="flex h-60 flex-col justify-between text-end type-support leading-none sm:h-80">
        <span>{number(100)}</span>
        <span>{number(0)}</span>
      </div>
      <div className="relative flex h-60 gap-[3px] sm:h-80">
        {parts.map(part => (
          <div key={part.key} className="relative overflow-hidden rounded-[3px] bg-track" style={{flex: `${part.points} 0 0`}}>
            <div className="absolute inset-x-0 bottom-0" style={{height: `${part.level}%`, backgroundColor: color}} />
          </div>
        ))}
        {/* Edged in the card's color, so the line stands clear of any score color in both themes. */}
        <div className="absolute -end-2 start-0 h-0.5 bg-foreground shadow-[0_0_0_2px_var(--surface)]" style={{bottom: `calc(${total}% - 1px)`}} />
      </div>
      <div className="relative w-9">
        <span className="absolute start-1 translate-y-1/2 type-section leading-none text-foreground" style={{bottom: `${total}%`}}>{number(Math.round(total))}</span>
      </div>
      <div className="@container col-start-2 mt-2">
        {/* The narrow columns stand close together, so their numbers never outgrow the figure. */}
        <div className="flex gap-[3px] text-center type-support text-[min(0.9375rem,9cqi)]! font-medium text-foreground">
          {parts.map((part, i) => <span key={part.key} className="min-w-0" style={{flex: `${part.points} 0 0`}}>{number(i + 1)}</span>)}
        </div>
      </div>
    </div>
  );
}
