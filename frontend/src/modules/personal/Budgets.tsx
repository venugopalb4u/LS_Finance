// Monthly budgets, and how each one stands in any month you choose
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import MonthDashboard from '../../shared/components/MonthDashboard';
import OwnerFilter from '../../shared/components/OwnerFilter';
import RecordPage from '../../shared/components/RecordPage';
import Tabs from '../../shared/components/Tabs';
import { rupees, today } from '../../shared/format';

interface Row { name: string; limit: number; spent: number; used_pct: number }

const move = (month: string, step: number) => {
  const d = new Date(`${month}-01T00:00`);
  d.setMonth(d.getMonth() + step);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

function BudgetStatus() {
  const { t, lang } = useApp();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [owner, setOwner] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    let current = true;
    api<Row[]>(`/budget-status?month=${month}${owner ? `&owner=${owner}` : ''}`).then((d) => current && setRows(d)).catch(() => current && setRows([]));
    return () => { current = false; };
  }, [month, owner]);
  const limit = (rows ?? []).reduce((s, r) => s + r.limit, 0);
  const spent = (rows ?? []).reduce((s, r) => s + r.spent, 0);
  return (
    <div className="card mt-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="m-0 mr-auto text-base font-bold">{t('How each budget stands')}</h2>
        <OwnerFilter modules={['personal']} value={owner} onChange={setOwner} />
        <button className="btn !px-2" onClick={() => setMonth(move(month, -1))} aria-label={t('Previous month')}><ChevronLeft size={18} /></button>
        <strong className="min-w-32 text-center">{new Date(`${month}-01T00:00`).toLocaleString(lang === 'te' ? 'te-IN' : 'en-IN', { month: 'long', year: 'numeric' })}</strong>
        <button className="btn !px-2" onClick={() => setMonth(move(month, 1))} aria-label={t('Next month')}><ChevronRight size={18} /></button>
      </div>
      {rows && rows.length === 0 && <p className="m-0 text-sm text-muted">{t('No budgets set yet. Add one above.')}</p>}
      {(rows ?? []).map((r) => (
        <div key={r.name} className="mb-2">
          <div className="flex justify-between gap-2 text-sm"><span>{r.name}</span><span className="money">{rupees(r.spent)} / {rupees(r.limit)} · {r.used_pct}%</span></div>
          <span className="block h-2 overflow-hidden rounded bg-line"><span className={`grow-x block h-full ${r.used_pct > 100 ? 'bg-bad' : r.used_pct >= 80 ? 'bg-warn' : 'bg-brand'}`} style={{ width: `${Math.min(r.used_pct, 100)}%` }} /></span>
        </div>
      ))}
      {rows && rows.length > 0 && <p className="mb-0 mt-2 text-sm font-semibold">{t('Total')}: <span className="money">{rupees(spent)} / {rupees(limit)}</span></p>}
    </div>
  );
}

export default function Budgets() {
  const { t } = useApp();
  const [tab, setTab] = useState<'budgets' | 'dashboard'>('budgets');
  return (
    <>
      <Tabs tabs={[{ key: 'budgets', label: t('Budgets') }, { key: 'dashboard', label: t('Dashboard') }]} active={tab} onChange={setTab} />
      {tab === 'budgets' ? <><RecordPage page="personal.budgets" /><BudgetStatus /></> : <><h1 className="m-0 mb-3 hidden text-2xl font-bold sm:block">{t('Budgets')} · {t('Dashboard')}</h1><MonthDashboard module="personal" /></>}
    </>
  );
}
