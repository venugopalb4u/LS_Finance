import { KeyRound, Pencil, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { levelOf, useApp } from '../../shared/app';
import ConfirmDialog from '../../shared/components/ConfirmDialog';
import DataTable, { type Column } from '../../shared/components/DataTable';
import Modal from '../../shared/components/Modal';
import PageTitle from '../../shared/components/PageTitle';
import SearchBox from '../../shared/components/SearchBox';
import type { Role, UserRow } from './types';
import UserEditor from './UserEditor';

export default function Users() {
  const { t, me, toast } = useApp();
  const canEdit = levelOf(me, 'admin.users') === 2;
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<{ user?: UserRow } | null>(null);
  const [resetting, setResetting] = useState<UserRow | null>(null);
  const [password, setPassword] = useState<{ name: string; value: string } | null>(null);
  const load = () => api<UserRow[]>(`/admin/users?q=${encodeURIComponent(q)}`).then(setUsers).catch((e) => toast(e.message, true));
  useEffect(() => { load(); }, [q]);
  useEffect(() => { api<Role[]>('/admin/roles').then(setRoles); }, []);

  const reset = async () => {
    const user = resetting!;
    setResetting(null);
    const r = await api(`/admin/users/${user.id}/reset-password`, { method: 'POST' });
    setPassword({ name: user.username, value: r.temporary_password });
  };

  const columns: Column<UserRow>[] = [
    { key: 'name', label: 'Name', render: (u) => <strong>{u.full_name}</strong> },
    { key: 'username', label: 'User name', render: (u) => u.username },
    { key: 'mobile', label: 'Mobile', render: (u) => u.mobile },
    { key: 'roles', label: 'Roles', render: (u) => roles.filter((r) => u.role_ids.includes(r.id)).map((r) => r.name).join(', ') || t('No role') },
    { key: 'status', label: 'Status', render: (u) => t(!u.is_active ? 'Disabled' : u.must_change_password ? 'Has temporary password' : 'Active') },
  ];

  return (
    <>
      <PageTitle title={t('Users')} hint={t('Step 1: add a user and choose a role. Step 2: adjust pages in Roles and Permissions if needed.')}>
        {canEdit && <button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} /> {t('Add user')}</button>}
      </PageTitle>
      <div className="mb-3"><SearchBox value={q} onChange={setQ} /></div>
      <DataTable columns={columns} rows={users} rowKey={(u) => u.id} actions={canEdit ? (u) => (
        <>
          <button className="btn !px-2.5" onClick={() => setEditing({ user: u })} title={t('Edit')} aria-label={t('Edit')}><Pencil size={16} /></button>
          <button className="btn !px-2.5" onClick={() => setResetting(u)} title={t('Reset password')} aria-label={t('Reset password')}><KeyRound size={16} /></button>
        </>
      ) : undefined} />
      {editing && <UserEditor user={editing.user} roles={roles} onClose={() => setEditing(null)} onSaved={(value) => {
        const name = editing.user?.username;
        setEditing(null);
        toast(t('Saved'));
        if (value) setPassword({ name: name ?? t('the new user'), value });
        load();
      }} />}
      {resetting && <ConfirmDialog title={t('Reset password')} text={`${t('Reset the password of')} ${resetting.full_name}?`} onConfirm={reset} onClose={() => setResetting(null)} />}
      {password && (
        <Modal title={t('Temporary password')} onClose={() => setPassword(null)} footer={<button className="btn-primary" onClick={() => setPassword(null)}>{t('Done')}</button>}>
          <p className="mt-0">{t('Give this to the user now. It is not shown again.')} ({password.name})</p>
          <p className="select-all rounded-xl border border-line bg-raised p-3 text-center font-mono text-lg">{password.value}</p>
        </Modal>
      )}
    </>
  );
}
