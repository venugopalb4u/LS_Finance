import { useState, type ChangeEvent, type FormEvent } from 'react';
import { api, ApiError } from '../../shared/api';
import { useApp } from '../../shared/app';
import { TextField } from '../../shared/components/Fields';

export default function PasswordForm() {
  const { t, signIn, toast } = useApp();
  const empty = { current: '', new: '', again: '' };
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const bind = (k: keyof typeof empty) => ({ type: 'password', value: values[k], error: errors[k],
    onChange: (e: ChangeEvent<HTMLInputElement>) => { setValues({ ...values, [k]: e.target.value }); setErrors({}); } });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (values.new !== values.again) return setErrors({ again: t('The two passwords are not the same') });
    try {
      const { token } = await api<{ token: string }>('/auth/password', { body: { current: values.current, new: values.new } });
      await signIn(token);
      setValues(empty);
      toast(t('Password changed'));
    } catch (err) {
      const ex = err as ApiError;
      setErrors(Object.keys(ex.fields).length ? ex.fields : { current: ex.message });
    }
  };
  return (
    <form onSubmit={submit} noValidate>
      <TextField label={t('Current password')} autoComplete="current-password" {...bind('current')} />
      <TextField label={t('New password')} autoComplete="new-password" hint={t('At least 8 characters with letters and numbers')} {...bind('new')} />
      <TextField label={t('New password again')} autoComplete="new-password" {...bind('again')} />
      <button className="btn-primary">{t('Change password')}</button>
    </form>
  );
}
