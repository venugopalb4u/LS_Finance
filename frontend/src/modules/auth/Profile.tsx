import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../../shared/api';
import { useApp } from '../../shared/app';
import { SelectField, TextField } from '../../shared/components/Fields';
import PageTitle from '../../shared/components/PageTitle';
import PasswordForm from './PasswordForm';
import { ThemeChoices } from '../../layout/ThemePicker';

export default function Profile() {
  const { me, t, lang, reload, toast } = useApp();
  const [name, setName] = useState(me!.full_name);
  const [upi, setUpi] = useState(me!.upi_id ?? '');
  const [calendar, setCalendar] = useState(localStorage.getItem('lsf_calendar') ?? 'fiscal');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/me', { method: 'PUT', body: { full_name: name, upi_id: upi, language: lang } });
      localStorage.setItem('lsf_calendar', calendar);
      setErrors({});
      await reload();
      toast(t('Saved'));
    } catch (err) {
      setErrors((err as ApiError).fields);
    }
  };
  return (
    <>
      <PageTitle title={t('My Profile')} hint={`${t('User name')}: ${me!.username}`} />
      <div className="grid gap-3 md:grid-cols-2">
        <form className="card" onSubmit={save} noValidate>
          <TextField label={t('Name')} value={name} onChange={(e) => setName(e.target.value)} error={errors.full_name} />
          <TextField label={t('UPI ID for invoices (optional)')} value={upi} onChange={(e) => setUpi(e.target.value)} error={errors.upi_id} placeholder="name@bank" />
          <SelectField label={t('Quarter and year follow')} value={calendar} onChange={(e) => setCalendar(e.target.value)}>
            <option value="fiscal">{t('Financial year (April to March)')}</option>
            <option value="calendar">{t('Calendar year (January to December)')}</option>
          </SelectField>
          <button className="btn-primary">{t('Save')}</button>
        </form>
        <div className="card"><PasswordForm /></div>
        <div className="card">
          <h2 className="m-0 mb-2 text-base font-bold">{t('Colour theme')}</h2>
          <ThemeChoices />
        </div>
      </div>
    </>
  );
}
