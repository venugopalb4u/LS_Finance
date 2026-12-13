import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import DataTable, { type Column } from '../../shared/components/DataTable';
import Modal from '../../shared/components/Modal';
import PageTitle from '../../shared/components/PageTitle';
import Pagination from '../../shared/components/Pagination';
import SearchBox from '../../shared/components/SearchBox';
import { day } from '../../shared/format';

interface Entry { id: number; at: string; user_name: string | null; action: string; table_name: string; record_id: string | null; old_data: unknown; new_data: unknown }

export default function AuditLog() {
  const { t } = useApp();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ rows: Entry[]; total: number }>({ rows: [], total: 0 });
  const [open, setOpen] = useState<Entry | null>(null);
  useEffect(() => { api(`/admin/audit?q=${encodeURIComponent(q)}&page=${page}`).then(setData); }, [q, page]);
  const columns: Column<Entry>[] = [
    { key: 'at', label: 'When', render: (r) => `${day(r.at)} ${new Date(r.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` },
    { key: 'who', label: 'Who', render: (r) => r.user_name },
    { key: 'action', label: 'Action', render: (r) => r.action },
    { key: 'record', label: 'Record', render: (r) => `${r.table_name} ${r.record_id ?? ''}` },
  ];
  const json = (v: unknown) => <pre className="whitespace-pre-wrap break-all rounded-xl bg-raised p-2 text-xs">{v ? JSON.stringify(v, null, 2) : '-'}</pre>;
  return (
    <>
      <PageTitle title={t('Audit Log')} hint={t('Who changed what, and when. Tap a row for details.')} />
      <div className="mb-3"><SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} /></div>
      <DataTable columns={columns} rows={data.rows} rowKey={(r) => r.id} onRowClick={setOpen} />
      <div className="mt-3 flex"><Pagination page={page} size={20} total={data.total} onPage={setPage} /></div>
      {open && (
        <Modal title={`${open.action} · ${open.table_name}`} onClose={() => setOpen(null)}>
          <p className="m-0 text-sm font-semibold">{t('Before')}</p>
          {json(open.old_data)}
          <p className="m-0 text-sm font-semibold">{t('After')}</p>
          {json(open.new_data)}
        </Modal>
      )}
    </>
  );
}
