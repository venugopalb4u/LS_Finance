// One crop season: cost, yield, sales and profit, also per acre
import { ArrowLeft, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import ChartCard from '../../shared/components/charts/ChartCard';
import RankedBars from '../../shared/components/charts/RankedBars';
import DataTable from '../../shared/components/DataTable';
import KpiCard from '../../shared/components/KpiCard';
import PageTitle from '../../shared/components/PageTitle';
import StatusBadge from '../../shared/components/StatusBadge';
import { day, rupees } from '../../shared/format';

interface Report {
  season: Record<string, any>;
  costs: { name: string; amount: string }[];
  harvests: { unit: string; quantity: string }[];
  sales: { sale_date: string; buyer: string; quantity: string; unit: string; rate: string; amount: string }[];
  profit: string;
  per_acre: { cost: string; revenue: string; profit: string; yield: { unit: string; quantity: string }[] };
}

export default function CropReport({ id, onBack }: { id: number; onBack: () => void }) {
  const { t } = useApp();
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api<Report>(`/crop-report/${id}`).then(setData).catch((e) => setError(e.message)); }, [id]);
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <p className="text-muted">{t('Loading')}...</p>;
  const s = data.season;
  const money = (label: string, value: unknown) => ({ label, value: Number(value), previous: null, format: 'money' as const, to: '', good: 'up' as const });
  const chart = { title: 'Cost split', type: 'pie', series: ['Amount'], data: data.costs.map((c) => ({ name: c.name, Amount: Number(c.amount) })) };

  return (
    <>
      <PageTitle title={`${t('Crop report')}: ${s.crop_id_label}`}
        hint={`${s.field_id_label} · ${Number(s.acres)} ${t('Acres')} · ${t('Sowing date')}: ${day(s.sow_date)}${s.harvest_date ? ` · ${t('Harvest date')}: ${day(s.harvest_date)}` : ''}`}>
        <button className="btn" onClick={onBack}><ArrowLeft size={16} /> {t('Back')}</button>
        <button className="btn" onClick={() => window.print()}><Printer size={16} /> {t('Print')}</button>
      </PageTitle>
      <p className="mt-0"><StatusBadge value={s.status} /></p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <KpiCard kpi={money('Cost', s.cost)} />
        <KpiCard kpi={money('Sales', s.revenue)} />
        <KpiCard kpi={money('Profit', data.profit)} />
        <KpiCard kpi={money('Cost per acre', data.per_acre.cost)} />
        <KpiCard kpi={money('Sales per acre', data.per_acre.revenue)} />
        <KpiCard kpi={money('Profit per acre', data.per_acre.profit)} />
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <ChartCard chart={chart}><RankedBars chart={chart} /></ChartCard>
        <div className="card chart-card">
          <h2 className="m-0 mb-2 text-base font-bold">{t('Yield')}</h2>
          {data.harvests.length === 0 && <p className="m-0 text-sm text-muted">{t('No harvest recorded yet')}</p>}
          {data.harvests.map((h) => (
            <p key={h.unit} className="my-1 text-sm">
              <strong>{Number(h.quantity)} {t(h.unit)}</strong> · {Number(data.per_acre.yield.find((y) => y.unit === h.unit)?.quantity)} {t(h.unit)} {t('per acre')}
            </p>
          ))}
        </div>
      </div>
      <h2 className="mb-2 mt-4 text-base font-bold">{t('Crop Sales')}</h2>
      {data.sales.length === 0 ? <p className="text-sm text-muted">{t('No sale recorded yet')}</p> : (
        <DataTable rows={data.sales.map((x, i) => ({ ...x, i }))} rowKey={(x) => x.i} columns={[
          { key: 'date', label: 'Date', render: (x) => day(x.sale_date) },
          { key: 'buyer', label: 'Buyer name', render: (x) => x.buyer },
          { key: 'qty', label: 'Quantity', render: (x) => `${Number(x.quantity)} ${t(x.unit)}` },
          { key: 'rate', label: 'Rate per unit', right: true, render: (x) => <span className="money">{rupees(x.rate)}</span> },
          { key: 'amount', label: 'Amount', right: true, render: (x) => <span className="money">{rupees(x.amount)}</span> },
        ]} />
      )}
      <p className="text-xs text-muted">{t('Profit counts every sale, paid or not. Costs not linked to this crop season, such as loan interest, are not included.')}</p>
    </>
  );
}
