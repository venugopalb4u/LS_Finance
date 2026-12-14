// Income, expense and net for any period, grouped by category, month, person, crop or building
import { Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MODULES } from '../../layout/menu';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import ChartCard, { monthName } from '../../shared/components/charts/ChartCard';
import RankedBars from '../../shared/components/charts/RankedBars';
import DataTable, { type Column, type Sort } from '../../shared/components/DataTable';
import EmptyState from '../../shared/components/EmptyState';
import ExportButtons from '../../shared/components/ExportButtons';
import OwnerFilter from '../../shared/components/OwnerFilter';
import PageTitle from '../../shared/components/PageTitle';
import PeriodFilter, { type Period } from '../../shared/components/PeriodFilter';
import SearchBox from '../../shared/components/SearchBox';
import type { TableData } from '../../shared/documents';
import { day, rupees, today } from '../../shared/format';
import { range } from '../../shared/period';

interface Row { name: string; income: number; expense: number; net: number }
const GROUPS: [string, string, string][] = [['category', 'Category', ''], ['month', 'Month', ''], ['party', 'Person', ''], ['crop', 'Crop', 'farm'], ['building', 'Building', 'rent']];
const thisYear = (): Period => ({ mode: 'year', anchor: today(), ...range('year', today()) });

export default function Reports() {
  const { t, me } = useApp();
  const modules = MODULES.slice(0, 3).filter(([m]) => Object.entries(me!.levels).some(([page, level]) => page.startsWith(`${m}.`) && level > 0));
  const [period, setPeriod] = useState<Period>(thisYear);
  const [module, setModule] = useState('');
  const [group, setGroup] = useState('category');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [owner, setOwner] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>(['', 'desc']);

  const groups = GROUPS.filter(([, , only]) => !only || (modules.some(([m]) => m === only) && (!module || module === only)));
  useEffect(() => { if (!groups.some(([g]) => g === group)) setGroup('category'); }, [module]);

  useEffect(() => {
    if (!period.from || !period.to) return;
    if (period.from > period.to) { setError(t('The start date is after the end date')); return; }
    let current = true;
    api<Row[]>(`/reports?start=${period.from}&end=${period.to}&group=${group}&module=${module}${owner ? `&owner=${owner}` : ''}`)
      .then((d) => { if (current) { setRows(d); setError(''); } }).catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [period, group, module, owner]);

  const groupLabel = GROUPS.find(([g]) => g === group)![1];
  const name = (r: Row) => (group === 'month' ? monthName(r.name) : r.name);
  let shown = (rows ?? []).filter((r) => name(r).toLowerCase().includes(q.toLowerCase()));
  if (sort[0]) {
    const key = sort[0] as keyof Row;
    shown = [...shown].sort((a, b) => (key === 'name' ? a.name.localeCompare(b.name) : (a[key] as number) - (b[key] as number)) * (sort[1] === 'asc' ? 1 : -1));
  }
  const total = (key: 'income' | 'expense' | 'net') => shown.reduce((sum, r) => sum + r[key], 0);
  const money = (key: 'income' | 'expense' | 'net', label: string): Column<Row> => ({
    key, label, right: true, render: (r) => <span className={`money ${key === 'net' && r.net < 0 ? 'text-bad' : ''}`}>{rupees(r[key])}</span>,
  });
  const columns: Column<Row>[] = [{ key: 'name', label: groupLabel, render: name }, money('income', 'Income'), money('expense', 'Expense'), money('net', 'Net')];
  const scope = module ? t(MODULES.find(([m]) => m === module)![1]) : t('All');
  const subtitle = `${day(period.from)} - ${day(period.to)} · ${scope}${q ? ` · ${q}` : ''}`;

  const table = async (): Promise<TableData> => ({
    title: `LS Finance - ${t('Reports')} - ${t(groupLabel)}`, subtitle,
    columns: columns.map((c) => ({ label: t(c.label), right: c.right })), money: [false, true, true, true],
    rows: shown.map((r) => [name(r), r.income, r.expense, r.net]),
    footer: [`${t('Income')}: ${rupees(total('income'))}    ${t('Expense')}: ${rupees(total('expense'))}    ${t('Net')}: ${rupees(total('net'))}`],
  });

  // months are shown in order; other groupings largest first
  const chartOf = (key: 'income' | 'expense', title: string) => ({ title, type: 'pie', series: ['Amount'], data: shown.filter((r) => r[key] > 0).map((r) => ({ name: name(r), Amount: r[key] })) });

  return (
    <>
      <PageTitle title={t('Reports')} hint={t('1. Choose the period and module. 2. Choose how to group. 3. Print or download.')}>
        <button className="btn" onClick={() => window.print()}><Printer size={16} /> {t('Print')}</button>
        <ExportButtons getTable={table} />
      </PageTitle>
      <div className="mb-3 flex flex-wrap items-center gap-2 no-print">
        <PeriodFilter value={period} onChange={setPeriod} modes={['day', 'month', 'quarter', 'year', 'custom']} />
        <OwnerFilter modules={module ? [module] : modules.map(([m]) => m)} value={owner} onChange={setOwner} />
        <select className="input !w-auto" value={module} onChange={(e) => setModule(e.target.value)} aria-label={t('Module')}>
          <option value="">{t('Module')}: {t('All')}</option>
          {modules.map(([m, label]) => <option key={m} value={m}>{t(label)}</option>)}
        </select>
        <select className="input !w-auto" value={group} onChange={(e) => { setGroup(e.target.value); setSort(['', 'desc']); }} aria-label={t('Group by')}>
          {groups.map(([g, label]) => <option key={g} value={g}>{t('Group by')}: {t(label)}</option>)}
        </select>
        <SearchBox value={q} onChange={setQ} />
      </div>
      <p className="print-only">{subtitle}</p>
      {error && <Alert>{error}</Alert>}
      {rows && shown.length === 0 && <EmptyState title={t('Nothing recorded in this period')} />}
      {shown.length > 0 && (
        <>
          <DataTable columns={columns} rows={shown} rowKey={(r) => r.name} sort={sort} onSort={setSort} />
          <p className="mb-3 font-bold">
            {t('Income')}: <span className="money">{rupees(total('income'))}</span> · {t('Expense')}: <span className="money">{rupees(total('expense'))}</span> · {t('Net')}: <span className="money">{rupees(total('net'))}</span>
          </p>
          {group !== 'month' && (
            <div className="grid gap-3 lg:grid-cols-2">
              <ChartCard chart={chartOf('expense', 'Expense')}><RankedBars chart={chartOf('expense', 'Expense')} /></ChartCard>
              <ChartCard chart={chartOf('income', 'Income')}><RankedBars chart={chartOf('income', 'Income')} /></ChartCard>
            </div>
          )}
        </>
      )}
    </>
  );
}
