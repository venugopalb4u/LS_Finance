// Print, PDF, Share and WhatsApp buttons, the same for invoices and receipts
import { Download, MessageCircle, Printer, Share2 } from 'lucide-react';
import { useApp } from '../../shared/app';
import { day, rupees } from '../../shared/format';
import { download, pdfBlob, printPages } from '../../shared/documents';
import { drawInvoice, type Invoice } from './invoiceDocument';

export default function DocumentActions({ doc, qr }: { doc: Invoice; qr: HTMLImageElement | null }) {
  const { t, toast } = useApp();
  const pages = () => drawInvoice(doc, qr, t);
  const fileName = `${doc.invoice_no.replace(/\//g, '-')}.pdf`;

  const share = async () => {
    const blob = await pdfBlob(pages());
    const file = new File([blob], fileName, { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: doc.invoice_no }).catch(() => {});
    } else {
      download(blob, fileName);
      toast(t('Sharing is not available here, so the PDF was downloaded'));
    }
  };

  // WhatsApp opens with the message ready; the user presses send
  const whatsapp = () => {
    const digits = doc.party_mobile!.replace(/\D/g, '');
    const upi = doc.owner.upi_id ? ` ${t('Pay by UPI')}: ${doc.owner.upi_id}.` : '';
    const message = Number(doc.balance) > 0
      ? `${t('Dear')} ${doc.party_name}, ${doc.invoice_no}: ${rupees(doc.balance)} ${t('is due on')} ${day(doc.due_date)}.${upi} - ${doc.owner.full_name}`
      : `${t('Dear')} ${doc.party_name}, ${t('we received your payment of')} ${rupees(doc.paid)} (${doc.invoice_no}). ${t('Thank you')}. - ${doc.owner.full_name}`;
    window.open(`https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  };

  return (
    <>
      <button className="btn !px-3" onClick={() => printPages(pages())}><Printer size={16} /> {t('Print')}</button>
      <button className="btn !px-3" onClick={async () => download(await pdfBlob(pages()), fileName)}><Download size={16} /> PDF</button>
      <button className="btn !px-3" onClick={share}><Share2 size={16} /> {t('Share')}</button>
      {doc.party_mobile && doc.state !== 'cancelled' && <button className="btn !px-3" onClick={whatsapp}><MessageCircle size={16} /> WhatsApp</button>}
    </>
  );
}
