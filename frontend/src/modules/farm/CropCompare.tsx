// All crop seasons side by side: profit and yield per acre
import { ArrowLeft, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import DataTable, { type Column, type Sort } from '../../shared/components/DataTable';
import EmptyState from '../../shared/components/EmptyState';
import PageTitle from '../../shared/components/PageTitle';
import SearchBox from '../../shared/components/SearchBox';
import { day, rupees } from '../../shared/format';

interface Row {
  id: number; crop: string; field: string; season: string; sow_date: string; acres: string; cost: string; sales: string;
  profit: string; cost_acre: string; profit_acre: string; yield_acre: string | null;
}

export default function CropCompare({ onBack, onOpen }: { onBack: () => void; onOpen: (id: number) => void }) {
  const { t } = useApp();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>(['profit_acre', 'desc']);
  useEffect(() => { api<Row[]>('/crop-compare').then(setRows).catch((e) => setError(e.message)); }, []);

  const money = (key: keyof Row, label: string): Column<Row> => ({ key, label, right: true, render: (r) => <span className="money">{rupees(r[key])}</span> });
  const columns: Column<Row>[] = [
    { key: 'crop', label: 'Crop', render: (r) => <strong>{r.crop}</strong> },
    { key: 'field', label: 'Field', render: (r) => r.field },
    { key: 'sow_date', label: 'Sowing date', render: (r) => day(r.sow_date) },
    { key: 'acres', label: 'Acres', right: true, render: (r) => Number(r.acres) },
    money('cost', 'Cost'), money('sales', 'Sales'), money('profit', 'Profit'), money('cost_acre', 'Cost per acre'), money('profit_acre', 'Profit per acre'),
    { key: 'yield_acre', label: 'Quintal per acre', right: true, render: (r) => (r.yield_acre === null ? '-' : Number(r.yield_acre)) },
  ];
  const numeric = ['acres', 'cost', 'sales', 'profit', 'cost_acre', 'profit_acre', 'yield_acre'];
  const shown = (rows ?? [])
    .filter((r) => `${r.crop} ${r.field}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const key = sort[0] as keyof Row;
      const order = numeric.includes(sort[0]) ? Number(a[key] ?? -Infinity) - Number(b[key] ?? -Infinity) : String(a[key]).localeCompare(String(b[key]));
      return sort[1] === 'asc' ? order : -order;
    });

  return (
    <>
      <PageTitle title={t('Compare seasons')} hint={t('Tap a row to open its crop report.')}>
        <button className="btn" onClick={onBack}><ArrowLeft size={16} /> {t('Back')}</button>
        <button className="btn" onClick={() => window.print()}><Printer size={16} /> {t('Print')}</button>
      </PageTitle>
      <div className="mb-3 no-print"><SearchBox value={q} onChange={setQ} /></div>
      {error && <Alert>{error}</Alert>}
      {rows && shown.length === 0 && <EmptyState title={t('No records yet')} />}
      {shown.length > 0 && <DataTable columns={columns} rows={shown} rowKey={(r) => r.id} sort={sort} onSort={setSort} onRowClick={(r) => onOpen(r.id)} />}
    </>
  );
}
