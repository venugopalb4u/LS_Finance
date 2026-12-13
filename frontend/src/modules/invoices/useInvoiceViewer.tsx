// "View invoice" button plus popup, for any list whose rows have an invoice
import { FileText } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../shared/app';
import InvoiceDialog from './InvoiceDialog';

export function useInvoiceViewer(module: 'farm' | 'rent') {
  const { t } = useApp();
  const [open, setOpen] = useState<{ module: 'farm' | 'rent'; id: number } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const button = (invoiceId: number | null | undefined, of: 'farm' | 'rent' = module) => invoiceId ? (
    <button className="btn !px-2.5" onClick={() => setOpen({ module: of, id: invoiceId })}><FileText size={16} /> {t('View invoice')}</button>
  ) : null;
  const dialog = open && <InvoiceDialog module={open.module} id={open.id} onClose={() => setOpen(null)} onChanged={() => setRefresh((v) => v + 1)} />;
  return { button, dialog, refresh };
}
