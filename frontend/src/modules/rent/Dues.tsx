// Monthly rent dues
import RecordPage from '../../shared/components/RecordPage';
import { useInvoiceViewer } from '../invoices/useInvoiceViewer';

export default function Dues() {
  const { button, dialog, refresh } = useInvoiceViewer('rent');
  return (
    <>
      <RecordPage page="rent.dues" refresh={refresh} rowExtras={(_, row) => button(row.invoice_id)} />
      {dialog}
    </>
  );
}
