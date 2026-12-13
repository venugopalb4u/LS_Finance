import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import EmptyState from '../../shared/components/EmptyState';
import PageTitle from '../../shared/components/PageTitle';

interface Backup { id: number; at: string; kind: string; file_name: string; ok: boolean; message: string }

export default function Backups() {
  const { t } = useApp();
  const [rows, setRows] = useState<Backup[]>([]);
  useEffect(() => { api<Backup[]>('/admin/backups').then(setRows); }, []);
  return (
    <>
      <PageTitle title={t('Backups')} hint={t('Run backup_db.cmd to back up and restore_db.cmd to prove a backup can be restored (backend/database folder).')} />
      {rows.length === 0 && <EmptyState title={t('No backup has been taken yet.')} />}
      {rows.map((b) => (
        <div key={b.id} className="card mb-2">
          <p className="m-0 font-semibold"><span className={b.ok ? 'text-good' : 'text-bad'}>{t(b.ok ? 'Success' : 'Failed')}</span> · {b.kind} · {new Date(b.at).toLocaleString('en-IN')}</p>
          <p className="m-0 break-all text-sm text-muted">{b.file_name} {b.message}</p>
        </div>
      ))}
    </>
  );
}
