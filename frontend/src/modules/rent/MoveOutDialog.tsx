// Guided move out: 1. date, 2. settle deposit and advance, 3. confirm
import { useState } from 'react';
import { api, ApiError } from '../../shared/api';
import { levelOf, useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import { TextField } from '../../shared/components/Fields';
import Modal from '../../shared/components/Modal';
import { rupees, today } from '../../shared/format';

type Lease = Record<string, any>;
const num = (v: string) => Math.max(Number(v) || 0, 0);

export default function MoveOutDialog({ lease, onClose, onDone }: { lease: Lease; onClose: () => void; onDone: () => void }) {
  const { t, me, toast } = useApp();
  const deposit = Number(lease.deposit);
  const dues = Number(lease.dues);
  const advance = Number(lease.advance);
  const canDeposit = levelOf(me, 'rent.deposits') === 2;
  const canRefund = levelOf(me, 'rent.payments') === 2;
  const [step, setStep] = useState(1);
  const [date, setDate] = useState(today());
  const [use, setUse] = useState(String(canDeposit ? Math.min(dues, deposit) : 0));
  const [deduct, setDeduct] = useState('0');
  const [back, setBack] = useState(String(canRefund ? advance : 0));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);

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
        { body: { end_date: date, use_for_dues: num(use), deduct: num(deduct), refund_deposit: refund, refund_advance: num(back) } });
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
          {line('Unpaid rent', dues)}{line('Deposit held', deposit)}{line('Advance held', advance)}
          <p className="mb-0 text-xs text-muted">{t('If rent for the last month is not billed yet, close this and add it with Add other dues or Generate dues first.')}</p>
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
