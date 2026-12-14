// Guided move out: 1. date, 2. settle deposit and advance, 3. confirm
import { useState } from 'react';
import { api, ApiError } from '../../shared/api';
import { levelOf, useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import { CheckboxField, TextField } from '../../shared/components/Fields';
import Modal from '../../shared/components/Modal';
import { rupees, today } from '../../shared/format';

type Lease = Record<string, any>;
const num = (v: string) => Math.max(Number(v) || 0, 0);

/** Rent and maintenance for the days from the 1st (or the lease start) to the move-out date: the same sum the server makes. */
function lastMonthEstimate(lease: Lease, day: string) {
  if (!day || day < lease.start_date) return 0;
  const d = new Date(`${day}T00:00`);
  const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);
  const start = new Date(`${lease.start_date}T00:00`);
  const from = start > monthStart ? start : monthStart;
  const total = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const days = Math.round((d.getTime() - from.getTime()) / 86400000) + 1;
  const years = Math.max(monthStart.getFullYear() - start.getFullYear() - (monthStart.getMonth() < start.getMonth() ? 1 : 0), 0);
  const rent = Number(lease.rent) * (1 + Number(lease.increase_pct ?? 0) / 100) ** years;
  const whole = rent + Number(lease.maintenance ?? 0);
  return Math.round((days < total ? (whole * days) / total : whole) * 100) / 100;
}

export default function MoveOutDialog({ lease, onClose, onDone }: { lease: Lease; onClose: () => void; onDone: () => void }) {
  const { t, me, toast } = useApp();
  const deposit = Number(lease.deposit);
  const baseDues = Number(lease.dues);
  const advance = Number(lease.advance);
  const canDeposit = levelOf(me, 'rent.deposits') === 2;
  const canRefund = levelOf(me, 'rent.payments') === 2;
  const [step, setStep] = useState(1);
  const [date, setDate] = useState(today());
  const [use, setUse] = useState(String(canDeposit ? Math.min(baseDues, deposit) : 0));
  const [deduct, setDeduct] = useState('0');
  const [back, setBack] = useState(String(canRefund ? advance : 0));
  const [billLast, setBillLast] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);

  const lastMonth = billLast ? lastMonthEstimate(lease, date) : 0;
  const dues = baseDues + lastMonth;
  const refund = canDeposit ? Math.round((deposit - num(use) - num(deduct)) * 100) / 100 : 0;
  const unpaid = Math.max(dues - num(use), 0);

  // typing clears the earlier messages
  const change = (set: (v: string) => void) => (e: { target: { value: string } }) => { set(e.target.value); setErrors({}); setGeneral(''); };

  const next = () => {
    const problems: Record<string, string> = {};
    if (!date) problems.end_date = t('required');
    if (step === 2) {
      if (num(use) > dues) problems.use_for_dues = `${t('Unpaid')}: ${rupees(dues)}`;
      if (refund < 0) problems.deduct = `${t('Deposit held')}: ${rupees(deposit)}`;
      if (num(back) > advance) problems.refund_advance = `${t('Advance held')}: ${rupees(advance)}`;
    }
    setErrors(problems);
    if (!Object.keys(problems).length) setStep(step + 1);
  };

  const finish = async () => {
    setBusy(true);
    try {
      const result = await api<{ message: string }>(`/actions/rent.leases/${lease.id}/move_out`,
        { body: { end_date: date, use_for_dues: num(use), deduct: num(deduct), refund_deposit: refund, refund_advance: num(back), bill_final: billLast } });
      toast(result.message);
      onDone();
    } catch (e) {
      const err = e as ApiError;
      setErrors(err.fields);
      setGeneral(err.message);
      setBusy(false);
    }
  };

  const line = (label: string, value: number, strong = false) => (
    <p className={`my-1 flex justify-between gap-3 ${strong ? 'font-bold' : ''}`}><span>{t(label)}</span><span className="money">{rupees(value)}</span></p>
  );
  const titles = ['Move-out date', 'Settle deposit and advance', 'Check and finish'];

  return (
    <Modal title={`${t('Move out')}: ${lease.tenant_id_label}`} onClose={onClose} footer={
      <>
        {step > 1 ? <button className="btn" onClick={() => setStep(step - 1)}>{t('Back')}</button> : <button className="btn" onClick={onClose}>{t('Cancel')}</button>}
        {step < 3 ? <button className="btn-primary" onClick={next}>{t('Next')}</button> : <button className="btn-primary" onClick={finish} disabled={busy}>{t('Finish')}</button>}
      </>}>
      <p className="m-0 text-sm font-semibold">{t('Step')} {step} / 3: {t(titles[step - 1])}</p>
      <div className="mb-3 mt-1 flex gap-1">{titles.map((s, i) => <div key={s} className={`h-1.5 flex-1 rounded ${i < step ? 'bg-accent' : 'bg-line'}`} />)}</div>
      {general && <Alert>{general}</Alert>}
      {step === 1 && (
        <>
          <TextField label={t('Move-out date')} type="date" required value={date} onChange={change(setDate)} error={errors.end_date} />
          <p className="m-0 text-sm text-muted">{t(lease.unit_id_label)}</p>
          <CheckboxField label={t('Bill the days of the last month')} checked={billLast} onChange={setBillLast} />
          <p className="m-0 text-xs text-muted">{t('Charges rent and maintenance only for the days up to the move-out date. Leave it off if that month is already billed.')}</p>
          {line('Unpaid rent', baseDues)}{lastMonth > 0 && line('Last month (days up to move-out)', lastMonth)}{line('Deposit held', deposit)}{line('Advance held', advance)}
        </>
      )}
      {step === 2 && (
        <>
          {!canDeposit && deposit > 0 && <p className="mt-0 text-sm text-warn">{t('You may not change deposits. Ask someone with access to Deposits.')}</p>}
          {canDeposit && deposit > 0 && (
            <>
              {dues > 0 && <TextField label={t('Deposit used for unpaid rent')} type="number" inputMode="decimal" value={use} onChange={change(setUse)} error={errors.use_for_dues} />}
              <TextField label={t('Deducted for damages')} type="number" inputMode="decimal" value={deduct} onChange={change(setDeduct)} error={errors.deduct} />
              {line('Deposit to refund', refund, true)}
            </>
          )}
          {canRefund && advance > 0 && <TextField label={t('Advance refunded')} type="number" inputMode="decimal" value={back} onChange={change(setBack)} error={errors.refund_advance} />}
          {deposit === 0 && advance === 0 && <p className="m-0 text-muted">{t('Nothing is held. Press Next.')}</p>}
        </>
      )}
      {step === 3 && (
        <>
          {line('Deposit used for unpaid rent', canDeposit ? num(use) : 0)}
          {line('Deducted for damages', canDeposit ? num(deduct) : 0)}
          {line('Give back to tenant', refund + num(back), true)}
          {unpaid > 0 && <p className="text-sm font-semibold text-bad">{t('Still unpaid after this')}: {rupees(unpaid)}</p>}
          <p className="mb-0 text-sm text-muted">{t('The lease will end and the flat will be marked vacant.')}</p>
        </>
      )}
    </Modal>
  );
}
