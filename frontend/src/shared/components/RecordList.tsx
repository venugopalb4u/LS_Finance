// The list screen for any kind of record: search, filters, period, sort, paging, add / edit,
// row actions, next-step prompt and empty-page guide.
import { Paperclip, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { levelOf, linkFor, useApp, type ActionDef, type FieldDef, type ResourceDef } from '../app';
import type { TableData } from '../documents';
import { day, rupees } from '../format';
import Alert from './Alert';
import Attachments from './Attachments';
import ConfirmDialog from './ConfirmDialog';
import DataTable, { type Column, type Sort } from './DataTable';
import EmptyState from './EmptyState';
import ExportButtons from './ExportButtons';
import NextStepBanner from './NextStepBanner';
import Pagination from './Pagination';
import PeriodFilter, { allTime } from './PeriodFilter';
import RecordForm, { type Lookup } from './RecordForm';
import SearchBox from './SearchBox';
import StatusBadge from './StatusBadge';

type Row = Record<string, any>;
interface Page { rows: Row[]; total: number; totals: Record<string, number>; split: Record<string, number> }
const TOTALLED = ['amount', 'balance', 'total', 'owed', 'outstanding'];

export interface ListExtensions {
  rowExtras?: (res: ResourceDef, row: Record<string, any>) => ReactNode;   // extra buttons a module adds to a row
  refresh?: number;                                                        // change to reload the list
}

export default function RecordList({ res, rowExtras, refresh }: { res: ResourceDef } & ListExtensions) {
  const { t, me, meta, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const canEdit = levelOf(me, res.page) === 2;
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState(params.get('q') ?? '');
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [period, setPeriod] = useState(allTime);
  const [filters, setFilters] = useState<Record<string, string>>(() => Object.fromEntries([...params].filter(([k]) => k.startsWith('f_'))));
  const [sort, setSort] = useState<Sort>(['', 'desc']);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [form, setForm] = useState<{ row?: Row } | null>(null);
  const [action, setAction] = useState<{ def: ActionDef; row?: Row } | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [files, setFiles] = useState<Row | null>(null);
  const [nextStep, setNextStep] = useState(false);
  const [filterLists, setFilterLists] = useState<Record<string, Lookup[]>>({});

  useEffect(() => { const timer = setTimeout(() => { setSearch(q); setPage(1); }, 350); return () => clearTimeout(timer); }, [q]);

  const fetchRows = useCallback((pageNo: number, pageSize: number) => {
    const query = new URLSearchParams({ q: search, page: String(pageNo), size: String(pageSize), sort: sort[0], dir: sort[1], ...filters });
    if (period.from) query.set('from', period.from);
    if (period.to) query.set('to', period.to);
    return api<Page>(`/records/${res.key}?${query}`);
  }, [res.key, search, sort, filters, period]);

  const load = useCallback(async () => {
    try {
      setData(await fetchRows(page, size));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [fetchRows, page, size]);
  useEffect(() => { load(); }, [load, refresh]);

  // printing includes every matching row, not only the page on screen
  const [printing, setPrinting] = useState(false);
  const print = async () => {
    try {
      const all = await fetchRows(1, 5000);
      setData(all);
      setPrinting(true);
      if (all.total > all.rows.length) toast(`${t('Only the first rows are printed. Narrow the period.')} (${all.rows.length})`, true);
    } catch (e) {
      toast((e as Error).message, true);
    }
  };
  useEffect(() => {
    if (!printing) return;
    const done = () => { setPrinting(false); load(); };
    window.addEventListener('afterprint', done, { once: true });
    const timer = setTimeout(() => window.print(), 150);
    return () => { clearTimeout(timer); window.removeEventListener('afterprint', done); };
  }, [printing]);

  // opened from the bottom "Add" button
  useEffect(() => {
    if (params.get('add') && canEdit && res.create) {
      setForm({});
      params.delete('add');
      setParams(params, { replace: true });
    }
  }, [params]);

  const filterFields = res.filters.map((name) => {
    const f = res.fields.find((x) => x.name === name);
    return { name, label: f?.label ?? 'Status', ref: f?.type === 'ref' ? f.ref : '', options: res.choices[name] ?? f?.options ?? [] };
  });
  useEffect(() => {
    filterFields.filter((f) => f.ref).forEach((f) =>
      api<Lookup[]>(`/lookup/${f.ref}`).then((list) => setFilterLists((all) => ({ ...all, [f.name]: list }))).catch(() => {}));
  }, [res.key]);

  const show = (row: Row, name: string, type: string, options: FieldDef['options']) => {
    const v = row[name];
    if (type === 'ref') return row[`${name}_label`] ?? '';
    if (v === null || v === undefined || v === '') return '';
    if (type === 'money') return <span className="money">{rupees(v)}</span>;
    if (type === 'date') return day(v);
    if (type === 'bool') return t(v ? 'Yes' : 'No');
    if (type === 'select') return t(options.find(([value]) => value === v)?.[1] ?? v);
    if (type === 'status') return <StatusBadge value={v} />;
    if (type === 'progress') {
      const pct = Number(v);
      return (
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-24 overflow-hidden rounded bg-line"><span className={`grow-x block h-full ${pct > 100 ? 'bg-bad' : pct >= 80 ? 'bg-warn' : 'bg-brand'}`} style={{ width: `${Math.min(pct, 100)}%` }} /></span>
          <span className="money">{pct}%</span>
        </span>
      );
    }
    return String(v);
  };

  const exportTable = async (): Promise<TableData> => {
    const all = await fetchRows(1, 5000);
    const cols = [...res.fields.filter((f) => f.list), ...res.computed.map((c) => ({ ...c, options: [] as [string, string][] }))];
    const value = (row: Row, c: (typeof cols)[number]): string | number => {
      const v = row[c.name];
      if (c.type === 'ref') return row[`${c.name}_label`] ?? '';
      if (v === null || v === undefined || v === '') return '';
      if (['money', 'number', 'int', 'progress'].includes(c.type)) return Number(v);
      if (c.type === 'date') return day(v);
      if (c.type === 'bool') return t(v ? 'Yes' : 'No');
      if (c.type === 'select') return t(c.options.find(([o]) => o === v)?.[1] ?? v);
      return t(String(v));
    };
    const rows = all.rows.filter((r) => !r.is_cancelled);          // cancelled entries are not exported
    return {
      title: `LS Finance - ${t(res.title)}`,
      subtitle: `${period.from ? `${day(period.from)} - ${day(period.to)}` : t('All time')}${search ? ` · ${search}` : ''}`,
      columns: cols.map((c) => ({ label: t(c.label), right: ['money', 'number', 'int', 'progress'].includes(c.type) })),
      money: cols.map((c) => c.type === 'money'),
      rows: rows.map((r) => cols.map((c) => value(r, c))),
      footer: [
        ...Object.entries(all.split ?? {}).map(([kind, v]) => `${t(res.fields.flatMap((f) => f.options).find(([o]) => o === kind)?.[1] ?? kind)}: ${rupees(v)}`),
        ...Object.entries(all.totals).filter(([name]) => TOTALLED.includes(name)).map(([name, v]) => `${t('Total')} ${t(cols.find((c) => c.name === name)?.label ?? name).toLowerCase()}: ${rupees(v)}`),
      ],
    };
  };

  const columns: Column<Row>[] = [
    ...res.fields.filter((f) => f.list).map((f) => ({ key: f.name, label: f.label, right: f.type === 'money', render: (row: Row) => show(row, f.name, f.type, f.options) })),
    ...res.computed.map((c) => ({ key: c.name, label: c.label, right: c.type === 'money', render: (row: Row) => show(row, c.name, c.type, []) })),
  ];
  if (new Set(data?.rows.map((r) => r.owner_id)).size > 1) columns.push({ key: 'owner_name', label: 'Owner', right: false, render: (row) => row.owner_name });

  const allowed = (a: ActionDef, row: Row) => {
    if (!a.row || a.custom || !canEdit || row.is_cancelled) return false;
    if (!a.when) return true;
    const [column, values] = a.when;
    return values[0] === 'positive' ? Number(row[column]) > 0 : values.includes(row[column]);
  };

  // categories and crops that come with the application can be changed only by the Admin
  const rowActions = (row: Row) => row.owner_id === null && !me!.is_admin ? <span className="text-xs text-muted">{t('Built in')}</span> : (
    <>
      {!row.is_cancelled && rowExtras?.(res, row)}
      {res.actions.filter((a) => allowed(a, row)).map((a) => <button key={a.key} className="btn !px-2.5" onClick={() => setAction({ def: a, row })}>{t(a.label)}</button>)}
      {res.attachments && !row.is_cancelled && <button className="btn !px-2.5" onClick={() => setFiles(row)} aria-label={t('Bill photos')} title={t('Bill photos')}><Paperclip size={16} /></button>}
      {canEdit && res.edit && !row.is_cancelled && <button className="btn !px-2.5" onClick={() => setForm({ row })} aria-label={t('Edit')} title={t('Edit')}><Pencil size={16} /></button>}
      {canEdit && res.delete && !row.is_cancelled && <button className="btn-danger !px-2.5" onClick={() => setRemoving(row)} aria-label={t(res.soft ? 'Cancel' : 'Delete')} title={t(res.soft ? 'Cancel' : 'Delete')}><Trash2 size={16} /></button>}
    </>
  );

  const save = async (values: Row) => {
    const editing = form?.row;
    await api(editing ? `/records/${res.key}/${editing.id}` : `/records/${res.key}`, { method: editing ? 'PUT' : 'POST', body: values });
    setForm(null);
    toast(t('Saved'));
    if (!editing) setNextStep(true);
    load();
  };

  const runAction = async (def: ActionDef, row: Row | undefined, values: Row) => {
    const result = await api<{ message: string }>(row ? `/actions/${res.key}/${row.id}/${def.key}` : `/actions/${res.key}/${def.key}`, { body: values });
    setAction(null);
    toast(result.message);
    load();
  };

  const remove = async () => {
    const row = removing!;
    setRemoving(null);
    try {
      await api(`/records/${res.key}/${row.id}`, { method: 'DELETE' });
      toast(t(res.soft ? 'Cancelled' : 'Deleted'));
      load();
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  // values an action form starts with: current utility charges, or the amount still due
  const actionStart = (def: ActionDef, row?: Row) => row && Object.fromEntries(def.fields
    .map((f) => [f.name, f.name === 'amount' ? row.balance ?? row.owed ?? row.amount : ['electricity', 'water', 'other'].includes(f.name) ? row[f.name] : undefined])
    .filter(([, v]) => v !== undefined));

  const [nextText, nextKey] = res.next as [string?, string?];
  const nextRes = meta?.resources.find((r) => r.key === nextKey);
  const filtering = !!(search || period.from || Object.values(filters).some(Boolean));
  const addButton = canEdit && res.create && <button className="btn-primary" onClick={() => setForm({})}><Plus size={16} /> {t('Add')} {t(res.singular)}</button>;
  const hasRowButtons = !!rowExtras || res.attachments || (canEdit && (res.edit || res.delete || res.actions.some((a) => a.row)));

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-sm text-muted">{t(res.hint)}</p>
        <div className="flex flex-wrap gap-2 no-print">
          <button className="btn" onClick={print}><Printer size={16} /> <span className="hidden sm:inline">{t('Print')}</span></button>
          <ExportButtons getTable={exportTable} />
          {canEdit && res.actions.filter((a) => !a.row).map((a) => <button key={a.key} className="btn-primary" onClick={() => setAction({ def: a })}>{t(a.label)}</button>)}
          {addButton}
        </div>
      </div>

      {nextStep && nextRes && levelOf(me, nextRes.page) === 2 && (
        <NextStepBanner text={nextText!} onSkip={() => setNextStep(false)} onNext={() => { setNextStep(false); navigate(linkFor(meta, nextKey!)); }} />
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2 no-print">
        <SearchBox value={q} onChange={setQ} />
        {res.date && <PeriodFilter value={period} onChange={(p) => { setPeriod(p); setPage(1); }} />}
        {filterFields.map((f) => (
          <select key={f.name} className="input !w-auto max-w-56" value={filters[`f_${f.name}`] ?? ''} aria-label={t(f.label)}
            onChange={(e) => { setFilters({ ...filters, [`f_${f.name}`]: e.target.value }); setPage(1); }}>
            <option value="">{t(f.label)}: {t('All')}</option>
            {f.ref ? (filterLists[f.name] ?? []).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)
              : f.options.map(([v, label]) => <option key={v} value={v}>{t(label)}</option>)}
          </select>
        ))}
      </div>

      <p className="print-only">{period.from ? `${day(period.from)} - ${day(period.to)}` : t('All time')}{search && ` · ${search}`}</p>
      {error && <Alert>{error}</Alert>}
      {!data && !error && <p className="text-muted">{t('Loading')}...</p>}
      {data && data.total === 0 && (
        <EmptyState title={t(filtering ? 'Nothing matches your search or filter' : 'No records yet')} text={filtering ? undefined : t(res.hint)}>
          {!filtering && addButton}
        </EmptyState>
      )}
      {data && data.total > 0 && (
        <>
          <DataTable columns={columns} rows={data.rows} rowKey={(r) => r.id} sort={sort} onSort={setSort}
            rowClass={(r) => (r.is_cancelled ? 'line-through opacity-50' : '')} actions={hasRowButtons ? rowActions : undefined} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="m-0 font-semibold">
              {Object.entries(data.split ?? {}).map(([kind, v]) => (
                <span key={kind} className="mr-4">{t(res.fields.flatMap((f) => f.options).find(([value]) => value === kind)?.[1] ?? kind)}: <span className="money">{rupees(v)}</span></span>
              ))}
              {Object.entries(data.totals).filter(([name]) => TOTALLED.includes(name))
                .map(([name, v]) => <span key={name} className="mr-4">{t('Total')} {t(columns.find((c) => c.key === name)?.label ?? name).toLowerCase()}: <span className="money">{rupees(v)}</span></span>)}
            </p>
            <Pagination page={page} size={size} total={data.total} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
          </div>
        </>
      )}

      {form && <RecordForm title={`${t(form.row ? 'Edit' : 'Add')} ${t(res.singular)}`} fields={res.fields} row={form.row} isEdit={!!form.row}
        steps={res.steps} owners={meta?.owners[res.key.split('.')[0]] ?? []} onSubmit={save} onClose={() => setForm(null)} />}
      {action && <RecordForm title={t(action.def.label)} fields={action.def.fields} message={action.def.confirm && t(action.def.confirm)}
        row={actionStart(action.def, action.row)} isEdit={!!action.row} onSubmit={(v) => runAction(action.def, action.row, v)} onClose={() => setAction(null)} />}
      {removing && <ConfirmDialog title={t(res.soft ? 'Cancel this entry?' : 'Delete this record?')}
        text={t(res.soft ? 'It stays in the list, struck through, and is no longer counted.' : 'This cannot be undone.')} onConfirm={remove} onClose={() => setRemoving(null)} />}
      {files && <Attachments resource={res.key} rowId={files.id} canEdit={canEdit} onClose={() => setFiles(null)} />}
    </section>
  );
}
