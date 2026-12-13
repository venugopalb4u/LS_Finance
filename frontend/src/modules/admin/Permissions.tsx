// Roles and Permissions (Admin only): 1. choose a role or user, 2. set access, 3. review and save
import { Copy, Eye, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MODULES } from '../../layout/menu';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import Modal from '../../shared/components/Modal';
import PageTitle from '../../shared/components/PageTitle';
import RecordForm from '../../shared/components/RecordForm';
import Tabs from '../../shared/components/Tabs';
import { field, type Role, type UserRow } from './types';

interface PageRow { key: string; module: string; label: string; level: number; role_level?: number; override?: number | null }
const NAMES = ['None', 'View', 'Edit'];

export default function Permissions() {
  const { t, toast, reload } = useApp();
  const [kind, setKind] = useState<'role' | 'user'>('role');
  const [roles, setRoles] = useState<Role[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [target, setTarget] = useState<number | ''>('');
  const [locked, setLocked] = useState(false);
  const [pages, setPages] = useState<PageRow[]>([]);
  // page -> new value; null means "follow the role" (user view only)
  const [changes, setChanges] = useState<Record<string, number | null>>({});
  const [dialog, setDialog] = useState<'' | 'review' | 'preview' | 'new' | 'copy'>('');

  const loadRoles = () => api<Role[]>('/admin/roles').then(setRoles);
  useEffect(() => { loadRoles(); api<UserRow[]>('/admin/users').then(setUsers); }, []);
  const load = () => {
    setChanges({});
    setLocked(false);
    if (!target) return setPages([]);
    api(`/admin/permissions/${kind}/${target}`).then((d) => { setPages(d.pages); setLocked(d.locked); }).catch((e) => toast(e.message, true));
  };
  useEffect(() => { load(); }, [kind, target]);

  const levelOf = (p: PageRow) => (p.key in changes ? changes[p.key] ?? p.role_level ?? 0 : p.level);
  const overridden = (p: PageRow) => (p.key in changes ? changes[p.key] !== null : p.override !== null && p.override !== undefined);

  const set = (p: PageRow, level: number | null) => setChanges((all) => {
    const next = { ...all, [p.key]: level };
    if (level === (kind === 'role' ? p.level : p.override ?? null)) delete next[p.key];
    return next;
  });

  const save = async () => {
    try {
      await api(`/admin/permissions/${kind}/${target}`, { method: 'PUT', body: { levels: changes } });
      setDialog('');
      toast(t('Saved. It applies on their next click.'));
      load();
      reload();
    } catch (e) {
      toast((e as Error).message, true);
    }
  };

  const targetName = kind === 'role' ? roles.find((r) => r.id === target)?.name : users.find((u) => u.id === target)?.full_name;
  const count = Object.keys(changes).length;
  const groups = MODULES.filter(([m]) => pages.some((p) => p.module === m));

  return (
    <>
      <PageTitle title={t('Roles and Permissions')} hint={t('1. Choose a role or user. 2. Set access. 3. Review and save.')}>
        <button className="btn" onClick={() => setDialog('new')}><Plus size={16} /> {t('New role')}</button>
        <button className="btn" disabled={kind !== 'role' || !target} onClick={() => setDialog('copy')}><Copy size={16} /> {t('Copy role')}</button>
      </PageTitle>

      <Tabs tabs={[{ key: 'role', label: t('By role') }, { key: 'user', label: t('By user') }]} active={kind} onChange={(k) => { setKind(k as 'role' | 'user'); setTarget(''); setPages([]); }} />
      <select className="input mb-3 sm:!w-80" value={target} onChange={(e) => setTarget(e.target.value ? Number(e.target.value) : '')} aria-label={t(kind === 'role' ? 'Role' : 'User')}>
        <option value="">{t(kind === 'role' ? 'Step 1: choose a role' : 'Step 1: choose a user')}</option>
        {kind === 'role' ? roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>) : users.map((u) => <option key={u.id} value={u.id}>{u.full_name} ({u.username})</option>)}
      </select>

      {locked && <p className="card text-warn">{t('Admin always has full access. This cannot be changed.')}</p>}

      {groups.map(([module, label]) => (
        <div key={module} className="card mb-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-base font-bold">{t(label)}</h2>
            {!locked && (
              <div className="flex items-center gap-1 text-sm">
                <span className="text-muted">{t('Set all')}:</span>
                {NAMES.map((n, level) => <button key={n} className="btn !px-3" onClick={() => pages.filter((p) => p.module === module).forEach((p) => set(p, level))}>{t(n)}</button>)}
              </div>
            )}
          </div>
          {pages.filter((p) => p.module === module).map((p) => (
            <div key={p.key} className={`flex flex-col gap-2 border-t border-line py-2 sm:flex-row sm:items-center sm:justify-between ${p.key in changes ? 'bg-brand-soft' : ''}`}>
              <div className="px-1">
                <span className="font-semibold">{t(p.label)}</span>
                {kind === 'user' && !locked && <span className={`ml-2 text-xs ${overridden(p) ? 'font-semibold text-warn' : 'text-muted'}`}>{t(overridden(p) ? 'Changed for this user' : 'From role')}</span>}
              </div>
              <div className="flex items-center gap-1" role="radiogroup" aria-label={t(p.label)}>
                {NAMES.map((n, level) => (
                  <button key={n} role="radio" aria-checked={levelOf(p) === level} disabled={locked}
                    className={`${levelOf(p) === level ? 'btn-primary' : 'btn'} flex-1 sm:w-20 sm:flex-none`} onClick={() => set(p, level)}>{t(n)}</button>
                ))}
                {kind === 'user' && !locked && (
                  <button className="btn !px-2.5" disabled={!overridden(p)} onClick={() => set(p, null)} title={t('Use the role setting')} aria-label={t('Use the role setting')}><RotateCcw size={16} /></button>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}

      {!!target && !locked && (
        <div className="sticky bottom-16 z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-raised p-3 shadow-lg sm:bottom-3">
          <span className="font-semibold">{count} {t('changes')}</span>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => setDialog('preview')}><Eye size={16} /> {t('Preview menu')}</button>
            <button className="btn" disabled={!count} onClick={() => setChanges({})}>{t('Cancel')}</button>
            <button className="btn-primary" disabled={!count} onClick={() => setDialog('review')}>{t('Review and save')}</button>
          </div>
        </div>
      )}

      {dialog === 'review' && (
        <Modal title={`${t('Changes for')} ${targetName}`} onClose={() => setDialog('')}
          footer={<><button className="btn" onClick={() => setDialog('')}>{t('Back')}</button><button className="btn-primary" onClick={save}>{t('Save')}</button></>}>
          {pages.filter((p) => p.key in changes).map((p) => (
            <p key={p.key} className="my-1 text-sm">
              <strong>{t(MODULES.find(([m]) => m === p.module)![1])} › {t(p.label)}</strong>: {t(NAMES[p.level])} → {t(NAMES[levelOf(p)])}{changes[p.key] === null ? ` (${t('From role')})` : ''}
            </p>
          ))}
        </Modal>
      )}
      {dialog === 'preview' && (
        <Modal title={`${t('Menu for')} ${targetName}`} onClose={() => setDialog('')}>
          {groups.filter(([m]) => pages.some((p) => p.module === m && levelOf(p) > 0)).map(([m, label]) => (
            <div key={m} className="mb-3">
              <p className="mb-1 mt-0 text-xs font-bold uppercase text-muted">{t(label)}</p>
              <div className="grid grid-cols-3 gap-2">
                {pages.filter((p) => p.module === m && levelOf(p) > 0).map((p) => (
                  <div key={p.key} className="rounded-xl border border-line bg-raised p-2 text-center text-xs font-semibold">{t(p.label)}<br /><span className="text-muted">{t(NAMES[levelOf(p)])}</span></div>
                ))}
              </div>
            </div>
          ))}
          {!pages.some((p) => levelOf(p) > 0) && <p className="m-0 text-muted">{t('Only My Profile')}</p>}
        </Modal>
      )}
      {(dialog === 'new' || dialog === 'copy') && (
        <RecordForm title={t(dialog === 'new' ? 'New role' : 'Copy role')} fields={[field('name', 'Role name', { required: true })]} onClose={() => setDialog('')}
          onSubmit={async (v) => {
            const made = await api('/admin/roles', { body: { name: v.name, copy_from: dialog === 'copy' ? target : null } });
            setDialog('');
            await loadRoles();
            setKind('role');
            setTarget(made.id);
            toast(t('Saved'));
          }} />
      )}
    </>
  );
}
