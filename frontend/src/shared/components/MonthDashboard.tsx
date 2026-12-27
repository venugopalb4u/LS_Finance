// A month's spending by category, with a second month beside it to compare. Used by Personal (Budgets), Farm and Rent.
import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useApp } from '../app';
import { day, rupees, today } from '../format';
import type { TableData } from '../documents';
import ExportButtons from './ExportButtons';
import Modal from './Modal';
import KpiCard from './KpiCard';
import OwnerFilter from './OwnerFilter';

interface Category { name: string; a: number; b: number; limit: number | null }
interface Entry { id: number; date: string; details: string; note: string | null; category: string; amount: number }
interface Data { a: { month: string; spent: number; entries: number }; b: { month: string; spent: number; entries: number } | null; limit: number | null; categories: Category[]; entries: Entry[] }

const move = (month: string, step: number) => {
  const d = new Date(`${month}-01T00:00`);
  d.setMonth(d.getMonth() + step);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Two thin bars per category (this month, compared month) with the amount printed at the end; a tick marks the budget limit. */
function CompareBars({ rows, a, b }: { rows: Category[]; a: string; b: string | null }) {
  const { t } = useApp();
  const max = Math.max(...rows.flatMap((r) => [r.a, r.b, r.limit ?? 0]), 1);
  const pct = (v: number) => `${(v / max) * 100}%`;
  const bar = (v: number, colour: string, label: string) => (
    <div className="flex items-center gap-2" title={`${label}: ${rupees(v)}`}>
      <div className="relative h-3 flex-1">
        {v > 0 && <div className={`grow-x absolute inset-y-0 left-0 rounded-r ${colour}`} style={{ width: pct(v), minWidth: 3 }} />}
      </div>
      <span className="money w-24 shrink-0 text-right text-xs">{v > 0 ? rupees(v) : '—'}</span>
    </div>
  );
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted">
        <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[var(--series-1)]" />{a}</span>
        {b && <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[var(--series-2)]" />{b}</span>}
        {rows.some((r) => r.limit) && <span><i className="mr-1.5 inline-block h-3 w-0.5 bg-bad align-middle" />{t('Budget limit')}</span>}
      </div>
      <ul className="m-0 list-none p-0">
        {rows.map((r) => (
          <li key={r.name} className="mb-3 grid gap-x-3 sm:grid-cols-[10rem_1fr]">
            <span className="text-sm">{t(r.name)}{r.limit && r.a > r.limit && <strong className="ml-2 text-xs text-bad">{t('Over budget')}</strong>}</span>
            <div className="relative grid gap-1">
              {bar(r.a, 'bg-[var(--series-1)]', a)}
              {b && bar(r.b, 'bg-[var(--series-2)]', b)}
              {r.limit ? <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-bad" style={{ left: `calc((100% - 6.5rem) * ${r.limit / max})` }} aria-hidden /> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MonthDashboard({ module }: { module: 'personal' | 'farm' | 'rent' }) {
  const { t, lang } = useApp();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [compare, setCompare] = useState<string>('prev');          // 'prev' follows the month, '' is none, or a month
  const [owner, setOwner] = useState('');
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [find, setFind] = useState('');
  const [filters, setFilters] = useState(false);
  const other = compare === 'prev' ? move(month, -1) : compare;
  const label = (m: string) => new Date(`${m}-01T00:00`).toLocaleString(lang === 'te' ? 'te-IN' : 'en-IN', { month: 'long', year: 'numeric' });

  useEffect(() => {
    let current = true;
    setFailed(false);
    api<Data>(`/month-dashboard/${module}?month=${month}${other ? `&compare=${other}` : ''}${owner ? `&owner=${owner}` : ''}`)
      .then((d) => current && setData(d)).catch(() => current && (setFailed(true), setData(null)));
    return () => { current = false; };
  }, [module, month, other, owner]);

  const months = useMemo(() => Array.from({ length: 24 }, (_, i) => move(today().slice(0, 7), -i)), []);
  const rows = (data?.categories ?? []).filter((c) => c.a > 0 || c.b > 0 || (c.limit ?? 0) > 0);
  const top = [...(data?.categories ?? [])].sort((x, y) => y.a - x.a)[0];
  const entries = (data?.entries ?? []).filter((e) => !find || `${e.details} ${e.category}`.toLowerCase().includes(find.toLowerCase()));
  const used = data?.limit ? Math.round((data.a.spent / data.limit) * 1000) / 10 : null;

  const table = async (): Promise<TableData> => ({
    title: `${t('Spending by category')} ${label(month)}`, subtitle: other ? `${label(month)} / ${label(other)}` : label(month),
    columns: [{ label: t('Category') }, { label: label(month), right: true }, ...(other ? [{ label: label(other), right: true }] : []), ...(data?.limit ? [{ label: t('Budget limit'), right: true }] : [])],
    rows: rows.map((r) => [t(r.name), r.a, ...(other ? [r.b] : []), ...(data?.limit ? [r.limit ?? ''] : [])]),
    money: [false, true, ...(other ? [true] : []), ...(data?.limit ? [true] : [])],
    footer: [`${t('Total')}: ${rupees(data?.a.spent)}${data?.b ? ` / ${rupees(data.b.spent)}` : ''}`],
  });

  const extras = (
    <>
      <OwnerFilter modules={[module]} value={owner} onChange={setOwner} />
      <label className="flex items-center gap-2 text-sm text-muted">{t('Compare with')}
        <select className="input !w-auto" value={compare} onChange={(e) => setCompare(e.target.value)}>
          <option value="prev">{t('Previous month')}</option>
          <option value="">{t('No comparison')}</option>
          {months.filter((m) => m !== month).map((m) => <option key={m} value={m}>{label(m)}</option>)}
        </select>
      </label>
    </>
  );

  return (
    <div>
      {/* the month always shows; the rest sits inline on wide screens and in a Filters popup on phones */}
      <div className="mb-3 flex flex-wrap items-center gap-2 no-print">
        <button className="btn !px-2" onClick={() => setMonth(move(month, -1))} aria-label={t('Previous month')}><ChevronLeft size={18} /></button>
        <strong className="min-w-32 text-center">{label(month)}</strong>
        <button className="btn !px-2" onClick={() => setMonth(move(month, 1))} aria-label={t('Next month')}><ChevronRight size={18} /></button>
        <button className="btn ml-auto sm:hidden" onClick={() => setFilters(true)}><SlidersHorizontal size={16} /> {t('Filters')}</button>
        <div className="ml-2 hidden flex-1 flex-wrap items-center gap-2 sm:flex">
          {extras}
          <span className="ml-auto flex gap-2"><ExportButtons getTable={table} /></span>
        </div>
      </div>
      {filters && (
        <Modal title={t('Filters')} onClose={() => setFilters(false)} footer={<button className="btn-primary" onClick={() => setFilters(false)}>{t('Done')}</button>}>
          <div className="grid gap-3">
            {extras}
            <div className="flex gap-2"><ExportButtons getTable={table} /></div>
          </div>
        </Modal>
      )}

      {failed && <p className="card text-bad">{t('Something went wrong')}</p>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard kpi={{ label: label(month), value: data.a.spent, previous: data.b ? data.b.spent : null, format: 'money', to: '', good: 'down' }} />
            {data.b && <KpiCard kpi={{ label: label(data.b.month), value: data.b.spent, previous: null, format: 'money', to: '', good: 'down' }} />}
            {used !== null && <KpiCard kpi={{ label: 'Budget used', value: used, previous: null, format: 'percent', to: '', good: 'down' }} />}
            <div className="card flex flex-col items-start gap-1 !p-3">
              <span className="text-sm text-muted">{t('Biggest category')}</span>
              <span className="text-xl font-extrabold text-heading sm:text-2xl">{top && top.a > 0 ? t(top.name) : '—'}</span>
              <span className="money text-xs text-muted">{top && top.a > 0 ? rupees(top.a) : ''} · {data.a.entries} {t('entries')}</span>
            </div>
          </div>

          <div className="card mt-3">
            <h2 className="m-0 mb-3 text-base font-bold">{t('Where the money went, by category')}</h2>
            {rows.length === 0 ? <p className="m-0 text-sm text-muted">{t('No spending in this month')}</p> : <CompareBars rows={rows} a={label(month)} b={other ? label(other) : null} />}
          </div>

          <div className="card mt-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 text-base font-bold">{t('Every entry, largest first')} · {label(month)}</h2>
              <input className="input !w-auto no-print" placeholder={t('Search...')} value={find} onChange={(e) => setFind(e.target.value)} />
            </div>
            {/* phones: one card per entry; wider screens and print: the table */}
            <ul className="m-0 max-h-[28rem] list-none overflow-y-auto p-0 sm:hidden">
              {entries.map((e) => (
                <li key={e.id} className="border-t border-line py-2 text-sm">
                  <div className="flex items-baseline justify-between gap-2"><strong className="min-w-0 break-words">{e.details}</strong><span className="money shrink-0 font-semibold">{rupees(e.amount)}</span></div>
                  <div className="mt-0.5 flex justify-between gap-2 text-xs text-muted"><span>{t(e.category)}</span><span className="shrink-0">{day(e.date)}</span></div>
                </li>
              ))}
              {entries.length === 0 && <li className="border-t border-line py-3 text-sm text-muted">{t('No records yet')}</li>}
            </ul>
            <div className="hidden max-h-96 overflow-auto sm:block print:max-h-none">
              <table className="w-full min-w-[480px] border-collapse text-sm">
                <thead><tr className="text-left text-muted">
                  <th className="sticky top-0 bg-card py-1.5">{t('Date')}</th><th className="sticky top-0 bg-card">{t('Details')}</th><th className="sticky top-0 bg-card">{t('Category')}</th><th className="sticky top-0 bg-card text-right">{t('Amount')}</th>
                </tr></thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.id} className="border-t border-line"><td className="py-1.5 pr-2 whitespace-nowrap">{day(e.date)}</td><td className="pr-2">{e.details}</td><td className="pr-2">{t(e.category)}</td><td className="money text-right">{rupees(e.amount)}</td></tr>
                  ))}
                  {entries.length === 0 && <tr><td colSpan={4} className="py-3 text-muted">{t('No records yet')}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
