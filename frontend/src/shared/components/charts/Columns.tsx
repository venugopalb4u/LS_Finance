// Side-by-side columns over time (income and expense per month). Tap or hover a month to read it.
import { useState } from 'react';
import { useApp } from '../../app';
import { rupees } from '../../format';
import { monthName, type ChartData } from './ChartCard';

const COLOURS = ['bg-[var(--series-1)]', 'bg-[var(--series-2)]'];
const short = (v: number) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(v);

function roundUp(v: number) {
  const step = 10 ** Math.floor(Math.log10(v || 1));
  return Math.ceil(v / step) * step || 1;
}

export default function Columns({ chart }: { chart: ChartData }) {
  const { t } = useApp();
  const [picked, setPicked] = useState<number | null>(null);
  const top = roundUp(Math.max(...chart.data.flatMap((r) => chart.series.map((s) => Number(r[s])))));
  const row = chart.data[picked ?? chart.data.length - 1];
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <strong>{monthName(row.name)}</strong>
        {chart.series.map((s, i) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={`size-3 rounded-sm ${COLOURS[i]}`} />{t(s)} <span className="money font-semibold">{rupees(row[s])}</span>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <div className="flex h-44 flex-col justify-between text-right text-xs text-muted">
          <span>{short(top)}</span><span>{short(top / 2)}</span><span>0</span>
        </div>
        <div className="flex-1">
          <div className="relative flex h-44 items-end border-b border-line">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-line" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
            {chart.data.map((r, index) => (
              <button key={r.name} className={`relative flex h-full flex-1 cursor-pointer items-end justify-center gap-0.5 border-0 p-0 ${picked === index ? 'bg-brand-soft' : 'bg-transparent'}`}
                onMouseEnter={() => setPicked(index)} onFocus={() => setPicked(index)} onClick={() => setPicked(index)}
                aria-label={`${monthName(r.name)}: ${chart.series.map((s) => `${t(s)} ${rupees(r[s])}`).join(', ')}`}>
                {chart.series.map((s, i) => <span key={s} className={`grow-y w-1/4 max-w-5 rounded-t ${COLOURS[i]}`} style={{ height: `${(Number(r[s]) / top) * 100}%` }} />)}
              </button>
            ))}
          </div>
          <div className="mt-1 flex text-xs text-muted">{chart.data.map((r) => <span key={r.name} className="flex-1 text-center">{monthName(r.name)}</span>)}</div>
        </div>
      </div>
    </>
  );
}
