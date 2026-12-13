// Farm and rent invoices, one tab each. "View invoice" opens PDF, print, share, UPI QR and WhatsApp.
import RecordPage from '../../shared/components/RecordPage';
import { useInvoiceViewer } from './useInvoiceViewer';

export default function Invoices() {
  const { button, dialog, refresh } = useInvoiceViewer('farm');
  return (
    <>
      <RecordPage page="invoices" tabTitle={(key) => (key.startsWith('farm') ? 'Farm' : 'Rent / Tenant')} refresh={refresh}
        rowExtras={(res, row) => button(row.id, res.key.startsWith('farm') ? 'farm' : 'rent')} />
      {dialog}
    </>
  );
}
