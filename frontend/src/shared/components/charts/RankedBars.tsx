// Horizontal bars, largest first, each with its name and amount. Used for "by category" breakdowns.
import { useApp } from '../../app';
import { rupees } from '../../format';
import type { ChartData } from './ChartCard';

const SHOWN = 7;

export default function RankedBars({ chart }: { chart: ChartData }) {
  const { t } = useApp();
  const key = chart.series[0];
  const sorted = [...chart.data].sort((a, b) => b[key] - a[key]);
  const rows = sorted.slice(0, SHOWN);
  if (sorted.length > SHOWN) rows.push({ name: 'Other', [key]: sorted.slice(SHOWN).reduce((sum, r) => sum + r[key], 0) });
  const max = Math.max(...rows.map((r) => Math.abs(r[key])), 1);
  const total = sorted.reduce((sum, r) => sum + r[key], 0);
  return (
    <ul className="m-0 list-none p-0">
      {rows.map((r) => (
        <li key={r.name} className="mb-2" title={`${r.name}: ${rupees(r[key])}${total > 0 ? ` (${Math.round((r[key] / total) * 100)}%)` : ''}`}>
          <div className="flex justify-between gap-2 text-sm"><span>{t(r.name)}</span><span className="money font-semibold">{rupees(r[key])}</span></div>
          <div className="mt-1 h-2.5">
            <div className={`grow-x h-full rounded-r ${r[key] < 0 ? 'bg-[var(--series-2)]' : 'bg-[var(--series-1)]'}`} style={{ width: `${Math.max((Math.abs(r[key]) / max) * 100, 1)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
