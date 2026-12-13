// Form popup built from field definitions. Multi-step forms show "Step 1 / 2"; errors appear under the field.
import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { useApp, type FieldDef } from '../app';
import { today } from '../format';
import Alert from './Alert';
import { CheckboxField, SelectField, TextField } from './Fields';
import Modal from './Modal';

export interface Lookup { id: number; label: string; kind?: string; owner_name?: string }

const initial = (f: FieldDef, row?: Record<string, any>) => {
  const v = row?.[f.name] ?? (f.default === 'today' ? today() : f.default === 'month' ? today().slice(0, 7) : f.default);
  return f.type === 'bool' ? !!v : v ?? '';
};
const INPUT_TYPE: Record<string, string> = { date: 'date', month: 'month', tel: 'tel', money: 'number', number: 'number', int: 'number' };

interface Props {
  title: string;
  fields: FieldDef[];
  row?: Record<string, any>;                  // values to start with
  isEdit?: boolean;
  steps?: string[];
  message?: string;                           // shown above the fields
  submitLabel?: string;
  owners?: { id: number; full_name: string }[];
  onSubmit: (values: Record<string, any>) => Promise<void>;
  onClose: () => void;
}

export default function RecordForm({ title, fields, row, isEdit, steps = [], message, submitLabel = 'Save', owners = [], onSubmit, onClose }: Props) {
  const { t, me } = useApp();
  const shown = fields.filter((f) => f.form);
  const [values, setValues] = useState<Record<string, any>>(() => Object.fromEntries(shown.map((f) => [f.name, initial(f, row)])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [lookups, setLookups] = useState<Record<string, Lookup[]>>({});
  const total = Math.max(steps.length, 1);
  // an owner choice is only needed when the user manages others and no linked record decides it
  const askOwner = owners.length > 1 && !isEdit && !shown.some((f) => f.type === 'ref' && f.required);

  useEffect(() => {
    [...new Set(shown.filter((f) => f.type === 'ref').map((f) => f.ref))].forEach((name) =>
      api<Lookup[]>(`/lookup/${name}`).then((list) => setLookups((all) => ({ ...all, [name]: list }))).catch(() => setGeneral(t('Could not load the lists'))));
  }, []);

  const set = (name: string, v: unknown) => {
    setValues((all) => ({ ...all, [name]: v, ...(name === 'kind' && 'category_id' in all ? { category_id: '' } : {}) }));
    setErrors((all) => ({ ...all, [name]: '' }));
  };

  const submit = async () => {
    const missing = Object.fromEntries(shown.filter((f) => (!steps.length || f.step === step) && f.required && values[f.name] === '')
      .map((f) => [f.name, `${t(f.label)}: ${t('required')}`]));
    if (Object.keys(missing).length) return setErrors(missing);
    if (step < total) return setStep(step + 1);
    setBusy(true);
    setGeneral('');
    try {
      await onSubmit(values);
    } catch (e) {
      const err = e as ApiError;
      const bad = shown.find((f) => err.fields?.[f.name]);
      if (bad) {
        setErrors(err.fields);
        if (steps.length) setStep(bad.step);
      } else setGeneral(err.message);
      setBusy(false);
    }
  };

  const options = (f: FieldDef) => {
    const list = lookups[f.ref] ?? [];
    if (f.when_kind) return list.filter((o) => o.kind === values[f.when_kind]);
    // a new lease can only take a vacant flat
    if (f.ref === 'rent.units' && !isEdit && fields.some((x) => x.name === 'tenant_id')) return list.filter((o) => o.kind === 'vacant');
    return list;
  };

  const control = (f: FieldDef) => {
    const common = { key: f.name, label: t(f.label), error: errors[f.name], hint: f.hint && t(f.hint), required: f.required, value: values[f.name],
      onChange: (e: { target: { value: string } }) => set(f.name, e.target.value) };
    if (f.type === 'bool') return <CheckboxField key={f.name} label={t(f.label)} checked={values[f.name]} onChange={(v) => set(f.name, v)} />;
    if (f.type === 'select') return <SelectField {...common}>{f.options.map(([v, label]) => <option key={v} value={v}>{t(label)}</option>)}</SelectField>;
    if (f.type === 'ref') {
      return (
        <SelectField {...common}>
          <option value="">{lookups[f.ref] && !options(f).length ? t('Nothing to choose yet: add it first') : '-'}</option>
          {options(f).map((o) => <option key={o.id} value={o.id}>{o.label}{owners.length > 1 && o.owner_name ? ` (${o.owner_name})` : ''}</option>)}
        </SelectField>
      );
    }
    return <TextField {...common} type={INPUT_TYPE[f.type] ?? 'text'} step={f.type === 'int' ? 1 : 'any'}
      inputMode={['money', 'number'].includes(f.type) ? 'decimal' : f.type === 'int' ? 'numeric' : undefined} />;
  };

  return (
    <Modal title={title} onClose={onClose} footer={
      <>
        {step > 1 ? <button className="btn" onClick={() => setStep(step - 1)}>{t('Back')}</button> : <button className="btn" onClick={onClose}>{t('Cancel')}</button>}
        <button className="btn-primary" onClick={submit} disabled={busy}>{step < total ? t('Next') : t(total > 1 ? 'Finish' : submitLabel)}</button>
      </>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        {total > 1 && (
          <div className="mb-3">
            <p className="m-0 text-sm font-semibold">{t('Step')} {step} / {total}: {t(steps[step - 1])}</p>
            <div className="mt-1 flex gap-1">{steps.map((s, i) => <div key={s} className={`h-1.5 flex-1 rounded ${i < step ? 'bg-accent' : 'bg-line'}`} />)}</div>
          </div>
        )}
        {message && <p className="mt-0 text-sm text-warn">{message}</p>}
        {general && <Alert>{general}</Alert>}
        {askOwner && step === 1 && (
          <SelectField label={t('Owner')} value={values.owner_id ?? me?.id} onChange={(e) => set('owner_id', e.target.value)}>
            {owners.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
          </SelectField>
        )}
        {shown.filter((f) => !steps.length || f.step === step).map(control)}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
