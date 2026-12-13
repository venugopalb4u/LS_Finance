// Receipt for one rent payment or advance
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import Modal from '../../shared/components/Modal';
import { day, rupees } from '../../shared/format';
import DocumentActions from '../invoices/DocumentActions';
import type { Invoice } from '../invoices/invoiceDocument';

export default function ReceiptDialog({ paymentId, onClose }: { paymentId: number; onClose: () => void }) {
  const { t } = useApp();
  const [doc, setDoc] = useState<Invoice | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api<Invoice>(`/receipts/rent/${paymentId}`).then(setDoc).catch((e) => setError(e.message)); }, [paymentId]);
  return (
    <Modal title={doc?.invoice_no ?? t('Receipt')} onClose={onClose}
      footer={doc && <div className="flex w-full flex-wrap justify-end gap-2"><DocumentActions doc={doc} qr={null} /></div>}>
      {error && <Alert>{error}</Alert>}
      {!doc && !error && <p className="m-0 text-muted">{t('Loading')}...</p>}
      {doc && (
        <>
          <p className="m-0 text-xs text-muted">{t('Received from')}</p>
          <p className="m-0 font-bold">{doc.party_name}</p>
          <p className="mb-2 mt-0 text-sm">{doc.items[0].description}</p>
          <p className="m-0 text-2xl font-extrabold">{rupees(doc.total)}</p>
          <p className="m-0 text-sm text-muted">{day(doc.invoice_date)} · {doc.payments[0].mode.toUpperCase()} {doc.payments[0].reference}</p>
        </>
      )}
    </Modal>
  );
}
