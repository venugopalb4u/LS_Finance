import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import EmptyState from '../../shared/components/EmptyState';
import PageTitle from '../../shared/components/PageTitle';
import RecordForm from '../../shared/components/RecordForm';
import { field, type UserRow } from './types';

interface Share { id: number; owner_name: string; user_name: string; module: string; can_edit: boolean }

export default function Sharing() {
  const { t, toast } = useApp();
  const [shares, setShares] = useState<Share[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [adding, setAdding] = useState(false);
  const load = () => api<Share[]>('/admin/shares').then(setShares);
  useEffect(() => { load(); api<UserRow[]>('/admin/users').then(setUsers); }, []);
  const people: [string, string][] = users.map((u) => [String(u.id), u.full_name]);
  return (
    <>
      <PageTitle title={t('Data Sharing')} hint={t("Let a user see another owner's records, for example a family member or a property manager.")}>
        <button className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> {t('Share records')}</button>
      </PageTitle>
      {shares.length === 0 && <EmptyState title={t('Nothing is shared. Everyone sees only their own records.')} />}
      {shares.map((s) => (
        <div key={s.id} className="card mb-2 flex items-center justify-between gap-3">
          <span><strong>{s.user_name}</strong> {t(s.can_edit ? 'can view and edit' : 'can view')} <strong>{s.module}</strong> {t('records of')} <strong>{s.owner_name}</strong></span>
          <button className="btn-danger !px-2.5" aria-label={t('Delete')} onClick={() => api(`/admin/shares/${s.id}`, { method: 'DELETE' }).then(load)}><Trash2 size={16} /></button>
        </div>
      ))}
      {adding && users.length > 0 && <RecordForm title={t('Share records')} onClose={() => setAdding(false)}
        fields={[field('owner_id', 'Records of (owner)', { type: 'select', options: people, default: people[0][0] }),
          field('user_id', 'Can be seen by', { type: 'select', options: people, default: people[Math.min(1, people.length - 1)][0] }),
          field('module', 'Module', { type: 'select', options: [['personal', 'Personal'], ['farm', 'Farm'], ['rent', 'Rent / Tenant']], default: 'rent' }),
          field('can_edit', 'May also add and change', { type: 'bool', default: false })]}
        onSubmit={async (v) => { await api('/admin/shares', { body: { ...v, owner_id: Number(v.owner_id), user_id: Number(v.user_id) } }); setAdding(false); toast(t('Saved')); load(); }} />}
    </>
  );
}
