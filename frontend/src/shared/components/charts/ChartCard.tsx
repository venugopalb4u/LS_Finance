// Frame of every chart: title, and a table view of the same numbers
import { useState, type ReactNode } from 'react';
import { useApp } from '../../app';
import { rupees } from '../../format';

export interface ChartData { title: string; type: string; series: string[]; data: Record<string, any>[] }

export const monthName = (v: string) =>
  /^\d{4}-\d{2}$/.test(v) ? new Date(`${v}-01T00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }) : v;

export default function ChartCard({ chart, children }: { chart: ChartData; children: ReactNode }) {
  const { t } = useApp();
  const [table, setTable] = useState(false);
  const empty = !chart.data.some((row) => chart.series.some((s) => Number(row[s]) !== 0));
  return (
    <div className="card chart-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="m-0 text-base font-bold">{t(chart.title)}</h2>
        {!empty && <button className="btn !min-h-8 !px-2 !text-xs no-print" onClick={() => setTable(!table)}>{t(table ? 'Chart' : 'Table')}</button>}
      </div>
      {empty ? <p className="m-0 py-6 text-center text-sm text-muted">{t('Nothing recorded in this period')}</p>
        : table ? (
          <table className="w-full border-collapse text-sm">
            <thead><tr className="text-left"><th className="py-1">{t('Name')}</th>{chart.series.map((s) => <th key={s} className="py-1 text-right">{t(s)}</th>)}</tr></thead>
            <tbody>
              {chart.data.map((row) => (
                <tr key={row.name} className="border-t border-line">
                  <td className="py-1">{monthName(row.name)}</td>
                  {chart.series.map((s) => <td key={s} className="money py-1 text-right">{rupees(row[s])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ) : children}
    </div>
  );
}
