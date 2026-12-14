// Overview of a module: period, KPI cards and charts. Module pages add their own panels as children.
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { linkFor, useApp } from '../app';
import { iso, today } from '../format';
import { range, shift, type Period } from '../period';
import Alert from './Alert';
import ChartCard, { type ChartData } from './charts/ChartCard';
import Columns from './charts/Columns';
import RankedBars from './charts/RankedBars';
import KpiCard, { type Kpi } from './KpiCard';
import OwnerFilter from './OwnerFilter';
import PeriodFilter from './PeriodFilter';

const thisMonth = (): Period => ({ mode: 'month', anchor: today(), ...range('month', today()) });

/** The period of the same length just before this one. */
function previous(p: Period) {
  if (p.mode !== 'custom') return range(p.mode, shift(p.mode, p.anchor, -1));
  const from = new Date(`${p.from}T00:00`);
  const days = Math.round((new Date(`${p.to}T00:00`).getTime() - from.getTime()) / 86400000);
  const end = new Date(from);
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - days);
  return { from: iso(start), to: iso(end) };
}

export default function Dashboard({ module, children }: { module: string; children?: ReactNode }) {
  const { t, meta } = useApp();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<Period>(thisMonth);
  const [data, setData] = useState<{ kpis: Kpi[]; charts: ChartData[] } | null>(null);
  const [error, setError] = useState('');
  const [owner, setOwner] = useState('');

  useEffect(() => {
    if (!period.from || !period.to) return;
    if (period.from > period.to) { setError(t('The start date is after the end date')); return; }
    setError('');
    const before = previous(period);
    let current = true;
    api(`/dashboard/${module}?start=${period.from}&end=${period.to}&pstart=${before.from}&pend=${before.to}${owner ? `&owner=${owner}` : ''}`)
      .then((d) => current && setData(d)).catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [module, period, owner]);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 no-print"><PeriodFilter value={period} onChange={setPeriod} modes={['day', 'month', 'quarter', 'year', 'custom']} />{module !== 'home' && <OwnerFilter modules={[module]} value={owner} onChange={setOwner} />}</div>
      <p className="print-only">{period.from} - {period.to}</p>
      {error && <Alert>{error}</Alert>}
      {data && (
        <>
          <div className={`grid grid-cols-2 gap-3 ${data.kpis.length > 5 ? 'lg:grid-cols-3 xl:grid-cols-6' : data.kpis.length === 5 ? 'lg:grid-cols-5' : data.kpis.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
            {data.kpis.map((k) => <KpiCard key={k.label} kpi={k} onOpen={k.to ? () => navigate(linkFor(meta, k.to)) : undefined} />)}
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {data.charts.map((chart) => (
              <ChartCard key={chart.title} chart={chart}>
                {chart.type === 'bar' && chart.series.length > 1 ? <Columns chart={chart} /> : <RankedBars chart={chart} />}
              </ChartCard>
            ))}
            {children}
          </div>
        </>
      )}
    </>
  );
}
