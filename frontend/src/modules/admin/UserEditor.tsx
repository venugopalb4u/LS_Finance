import { useState } from 'react';
import { api, ApiError } from '../../shared/api';
import { useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import { CheckboxField, TextField } from '../../shared/components/Fields';
import Modal from '../../shared/components/Modal';
import type { Role, UserRow } from './types';

export default function UserEditor({ user, roles, onClose, onSaved }: { user?: UserRow; roles: Role[]; onClose: () => void; onSaved: (password?: string) => void }) {
  const { t } = useApp();
  const [v, setV] = useState({ username: user?.username ?? '', full_name: user?.full_name ?? '', mobile: user?.mobile ?? '', email: user?.email ?? '',
    is_active: user?.is_active ?? true, role_ids: user?.role_ids ?? [] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const save = async () => {
    try {
      const result = await api(user ? `/admin/users/${user.id}` : '/admin/users', { method: user ? 'PUT' : 'POST', body: v });
      onSaved(result.temporary_password);
    } catch (e) {
      const err = e as ApiError;
      setErrors(err.fields);
      setGeneral(Object.keys(err.fields).length ? '' : err.message);
    }
  };
  const bind = (key: 'username' | 'full_name' | 'mobile' | 'email') => ({ value: v[key], error: errors[key], autoCapitalize: 'none',
    onChange: (e: { target: { value: string } }) => { setV({ ...v, [key]: e.target.value }); setErrors({}); } });
  return (
    <Modal title={t(user ? 'Edit user' : 'Add user')} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>{t('Cancel')}</button><button className="btn-primary" onClick={save}>{t('Save')}</button></>}>
      {general && <Alert>{general}</Alert>}
      <TextField label={t('User name')} required {...bind('username')} />
      <TextField label={t('Name')} required {...bind('full_name')} />
      <TextField label={t('Mobile')} type="tel" {...bind('mobile')} />
      <TextField label={t('Email')} type="email" {...bind('email')} />
      <fieldset className="mb-3 rounded-xl border border-line">
        <legend className="px-1 text-sm font-semibold">{t('Roles')}</legend>
        {roles.map((r) => (
          <CheckboxField key={r.id} label={r.name} checked={v.role_ids.includes(r.id)}
            onChange={(on) => setV({ ...v, role_ids: on ? [...v.role_ids, r.id] : v.role_ids.filter((x) => x !== r.id) })} />
        ))}
      </fieldset>
      <CheckboxField label={t('Can sign in')} checked={v.is_active} onChange={(on) => setV({ ...v, is_active: on })} />
    </Modal>
  );
}
