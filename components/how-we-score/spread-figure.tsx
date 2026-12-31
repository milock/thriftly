import {scoreColor} from '@/lib/score-color';
import type {ScoreSpread} from '@/lib/score-parts';

/** Every scored store, counted by score. The text beside it gives the numbers. */
export function SpreadFigure({spread, label, half, number}: {
  spread: ScoreSpread; label: string; half: string; number: (value: number) => string;
}) {
  const most = Math.max(...spread.bins), step = 100 / spread.bins.length;
  return (
    <div role="img" aria-label={label} className="text-muted-foreground tabular">
      <div className="flex h-40 items-end gap-[3px] sm:h-52">
        {spread.bins.map((count, i) => (
          <div key={i} className="min-h-px flex-1 rounded-t-[3px]" style={{height: `${count / most * 100}%`, backgroundColor: scoreColor((i + 0.5) * step)}} />
        ))}
      </div>
      <div className="relative h-6 border-t border-border pt-1.5 type-support leading-none">
        {[0, 25, 50, 75, 100].map(tick => (
          <span key={tick} className={tick === 0 ? 'absolute start-0' : tick === 100 ? 'absolute end-0' : 'absolute -translate-x-1/2 rtl:translate-x-1/2'}
            style={tick % 100 ? {insetInlineStart: `${tick}%`} : undefined}>{number(tick)}</span>
        ))}
      </div>
      {/* The bracket sits under the bars it covers. Its words may be wider than it is. */}
      <div className="relative mt-1 h-9 type-support text-foreground">
        <div className="absolute flex justify-center border-t-2 border-foreground pt-1.5" style={{insetInlineStart: `${spread.low}%`, width: `${spread.high - spread.low}%`}}>
          <span className="whitespace-nowrap">{half}</span>
        </div>
      </div>
    </div>
  );
}
