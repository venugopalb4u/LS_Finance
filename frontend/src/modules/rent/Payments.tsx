// Payments and advances, with a receipt for each
import { Receipt } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../shared/app';
import RecordPage from '../../shared/components/RecordPage';
import ReceiptDialog from './ReceiptDialog';

export default function Payments() {
  const { t } = useApp();
  const [receipt, setReceipt] = useState<number | null>(null);
  return (
    <>
      <RecordPage page="rent.payments" rowExtras={(_, row) => row.mode !== 'refund' && (
        <button className="btn !px-2.5" onClick={() => setReceipt(row.id)}><Receipt size={16} /> {t('Receipt')}</button>
      )} />
      {receipt && <ReceiptDialog paymentId={receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}
