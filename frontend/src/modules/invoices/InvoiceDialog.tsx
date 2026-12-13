// Invoice popup used by the Invoices, Harvest and Sales, and Rent Dues pages
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { levelOf, useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import ConfirmDialog from '../../shared/components/ConfirmDialog';
import Modal from '../../shared/components/Modal';
import RecordForm from '../../shared/components/RecordForm';
import StatusBadge from '../../shared/components/StatusBadge';
import { day, rupees } from '../../shared/format';
import DocumentActions from './DocumentActions';
import { upiLink, type Invoice } from './invoiceDocument';

export default function InvoiceDialog({ module, id, onClose, onChanged }: { module: 'farm' | 'rent'; id: number; onClose: () => void; onChanged?: () => void }) {
  const { t, me, meta, toast } = useApp();
  const [inv, setInv] = useState<Invoice | null>(null);
  const [qr, setQr] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState('');
  const [step, setStep] = useState<'' | 'pay' | 'cancel'>('');
  const resource = meta?.resources.find((r) => r.key === `${module}.invoices`);
  const canEdit = !!resource && levelOf(me, 'invoices') === 2;

  const load = () => api<Invoice>(`/invoices/${module}/${id}`).then(setInv).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [module, id]);
  useEffect(() => {
    const link = inv && upiLink(inv);
    if (!link) return setQr(null);
    import('qrcode').then(async (QR) => {
      const img = new Image();
      img.src = await QR.toDataURL(link, { width: 300, margin: 1 });
      await img.decode();
      setQr(img);
    }).catch(() => setQr(null));
  }, [inv]);

  const pay = async (values: Record<string, unknown>) => {
    await api(`/actions/${module}.invoices/${id}/pay`, { body: values });
    setStep('');
    toast(t('Payment recorded'));
    await load();
    onChanged?.();
  };
  const cancel = async () => {
    setStep('');
    try {
      await api(`/actions/${module}.invoices/${id}/cancel`, { body: {} });
      toast(t('Invoice cancelled'));
      await load();
      onChanged?.();
    } catch (e) {
      toast((e as Error).message, true);
    }
  };

  const open = inv && ['issued', 'part_paid', 'overdue'].includes(inv.state);
  const payAction = resource?.actions.find((a) => a.key === 'pay');

  return (
    <Modal title={inv?.invoice_no ?? t('Invoice')} onClose={onClose} footer={inv && (
      <div className="flex w-full flex-wrap justify-end gap-2">
        <DocumentActions doc={inv} qr={qr} />
        {open && canEdit && <button className="btn-primary" onClick={() => setStep('pay')}>{t('Record payment')}</button>}
      </div>
    )}>
      {error && <Alert>{error}</Alert>}
      {!inv && !error && <p className="m-0 text-muted">{t('Loading')}...</p>}
      {inv && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="m-0 text-xs text-muted">{t('Bill to')}</p>
              <p className="m-0 font-bold">{inv.party_name}</p>
              <p className="m-0 text-sm">{inv.party_mobile}</p>
            </div>
            <div className="text-right text-sm">
              <StatusBadge value={inv.state} />
              <p className="m-0">{t('Date')}: {day(inv.invoice_date)}</p>
              <p className="m-0">{t('Due date')}: {day(inv.due_date)}</p>
            </div>
          </div>
          <div className="mt-3 border-t border-line">
            {inv.items.map((item, i) => (
              <div key={i} className="flex justify-between gap-3 border-b border-line py-2 text-sm">
                <span>{item.description}<span className="block text-xs text-muted">{Number(item.quantity)} × {rupees(item.rate)}{Number(item.tax_pct) ? ` + ${t('Tax')} ${Number(item.tax_pct)}%` : ''}</span></span>
                <span className="money font-semibold">{rupees(item.amount)}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 text-right text-sm">
            {Number(inv.tax) > 0 && <p className="m-0">{t('Tax')}: <span className="money">{rupees(inv.tax)}</span></p>}
            <p className="m-0">{t('Total')}: <span className="money font-bold">{rupees(inv.total)}</span></p>
            <p className="m-0">{t('Paid')}: <span className="money">{rupees(inv.paid)}</span></p>
            <p className="m-0 text-base font-extrabold">{t('Balance due')}: <span className="money">{rupees(inv.balance)}</span></p>
          </div>
          {inv.payments.map((p, i) => <p key={i} className="m-0 text-xs text-muted">{day(p.pay_date)} · {p.mode.toUpperCase()} · {rupees(p.amount)} {p.reference}</p>)}
          {qr && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-line p-2">
              <img src={qr.src} alt={t('UPI payment QR code')} className="size-28 rounded bg-white" />
              <p className="m-0 text-sm"><strong>{t('Scan to pay with any UPI app')}</strong><br />{rupees(inv.balance)} · {inv.owner.upi_id}<br /><span className="text-xs text-muted">{t('Record the payment here after you receive it.')}</span></p>
            </div>
          )}
          {open && !inv.owner.upi_id && inv.owner_id === me!.id && <p className="mb-0 text-xs text-warn">{t('Add your UPI ID in My Profile to show a payment QR code.')}</p>}
          {open && canEdit && Number(inv.paid) === 0 && <button className="btn-danger mt-3" onClick={() => setStep('cancel')}>{t('Cancel invoice')}</button>}
        </>
      )}
      {step === 'pay' && payAction && <RecordForm title={t('Record payment')} fields={payAction.fields} row={{ amount: inv!.balance }} isEdit onSubmit={pay} onClose={() => setStep('')} />}
      {step === 'cancel' && <ConfirmDialog title={t('Cancel invoice')} text={t('Cancel this invoice?')} onConfirm={cancel} onClose={() => setStep('')} />}
    </Modal>
  );
}
