// Harvests and crop sales
import RecordPage from '../../shared/components/RecordPage';
import { useInvoiceViewer } from '../invoices/useInvoiceViewer';

export default function HarvestSales() {
  const { button, dialog, refresh } = useInvoiceViewer('farm');
  return (
    <>
      <RecordPage page="farm.sales" refresh={refresh} rowExtras={(res, row) => (res.key === 'farm.sales' ? button(row.invoice_id) : null)} />
      {dialog}
    </>
  );
}
