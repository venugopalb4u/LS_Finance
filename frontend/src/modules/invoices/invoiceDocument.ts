// Draws the invoice as A4 pages on a canvas. The same pages are used for PDF, print and share, so all
// three look alike. The device's own fonts draw ₹ and Telugu correctly (the approach used in LS Nursery).
import { documentColour } from '../../shared/themes';
import { A4, drawLogo, FONT, newCanvas, PAD, wrap } from '../../shared/documents';
import { day, rupees } from '../../shared/format';

export interface Invoice {
  id: number; invoice_no: string; invoice_date: string; due_date: string; party_name: string; party_mobile: string | null;
  state: string; owner_id: number; subtotal: string; tax: string; total: string; paid: string; balance: string;
  owner: { full_name: string; mobile: string | null; upi_id: string | null };
  items: { description: string; quantity: string; rate: string; tax_pct: string; amount: string }[];
  payments: { pay_date: string; amount: string; mode: string; reference: string | null }[];
}

/** Payment link a UPI app understands: payee, exact balance and invoice number. */
export function upiLink(inv: Invoice): string | null {
  if (!inv.owner.upi_id || Number(inv.balance) <= 0) return null;
  const q = new URLSearchParams({ pa: inv.owner.upi_id, pn: inv.owner.full_name, am: Number(inv.balance).toFixed(2), cu: 'INR', tn: inv.invoice_no });
  return `upi://pay?${q.toString().replace(/\+/g, '%20')}`;
}

const W = A4.w;
const H = A4.h;

export function drawInvoice(inv: Invoice, qr: HTMLImageElement | null, t: (s: string) => string): HTMLCanvasElement[] {
  const pages: HTMLCanvasElement[] = [];
  let ctx!: CanvasRenderingContext2D;
  let y = 0;
  const newPage = () => {
    const { canvas, ctx: context } = newCanvas(W, H);
    ctx = context;
    pages.push(canvas);
    y = PAD;
  };
  const text = (value: string, x: number, size = 14, options: { bold?: boolean; color?: string; right?: boolean } = {}) => {
    ctx.font = `${options.bold ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = options.color ?? '#111827';
    ctx.textAlign = options.right ? 'right' : 'left';
    ctx.fillText(value, x, y);
  };
  const line = () => {
    ctx.strokeStyle = '#d1d5db';
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(W - PAD, y);
    ctx.stroke();
  };
  const room = (needed: number, then?: () => void) => { if (y + needed > H - PAD) { newPage(); then?.(); } };

  newPage();
  const paid = inv.state === 'paid';
  y += 12;
  const nameX = drawLogo(ctx, PAD, y - 24, 56) ? PAD + 68 : PAD;
  text(inv.owner.full_name, nameX, 24, { bold: true, color: documentColour() });
  text(t(inv.state === 'cancelled' ? 'Cancelled invoice' : paid ? 'Receipt' : 'Invoice'), W - PAD, 22, { bold: true, right: true });
  y += 22;
  if (inv.owner.mobile) text(inv.owner.mobile, nameX, 13, { color: '#4b5563' });
  text(inv.invoice_no, W - PAD, 14, { bold: true, right: true });
  y += 20;
  text(`${t('Date')}: ${day(inv.invoice_date)}`, W - PAD, 13, { right: true });
  y += 18;
  text(`${t('Due date')}: ${day(inv.due_date)}`, W - PAD, 13, { right: true });
  y += 14;
  line();
  y += 26;
  text(t('Bill to'), PAD, 12, { color: '#6b7280' });
  y += 20;
  text(inv.party_name, PAD, 16, { bold: true });
  if (inv.party_mobile) { y += 18; text(inv.party_mobile, PAD, 13); }
  y += 30;

  const header = () => {
    text(t('Item'), PAD, 12, { bold: true });
    text(t('Quantity'), 500, 12, { bold: true, right: true });
    text(t('Rate'), 615, 12, { bold: true, right: true });
    text(t('Amount'), W - PAD, 12, { bold: true, right: true });
    y += 10;
    line();
    y += 22;
  };
  header();
  for (const item of inv.items) {
    ctx.font = `14px ${FONT}`;
    const lines = wrap(ctx, item.description + (Number(item.tax_pct) ? ` (${t('Tax')} ${Number(item.tax_pct)}%)` : ''), 330);
    room(lines.length * 20 + 10, header);
    text(String(Number(item.quantity)), 500, 14, { right: true });
    text(rupees(item.rate), 615, 14, { right: true });
    text(rupees(item.amount), W - PAD, 14, { right: true });
    for (const part of lines) { text(part, PAD, 14); y += 20; }
    y += 6;
  }
  line();
  y += 26;

  room(110);
  const totals: [string, string, boolean][] = [
    ...(Number(inv.tax) ? [[t('Subtotal'), rupees(inv.subtotal), false], [t('Tax'), rupees(inv.tax), false]] as [string, string, boolean][] : []),
    [t('Total'), rupees(inv.total), true], [t('Paid'), rupees(inv.paid), false], [t('Balance due'), rupees(inv.balance), true],
  ];
  for (const [label, value, bold] of totals) {
    text(label, 615, 14, { bold, right: true });
    text(value, W - PAD, bold ? 16 : 14, { bold, right: true });
    y += 24;
  }

  if (inv.payments.length) {
    y += 10;
    room(40 + inv.payments.length * 20);
    text(t('Payments received'), PAD, 13, { bold: true });
    y += 22;
    for (const p of inv.payments) {
      room(20);
      text(`${day(p.pay_date)} · ${p.mode.toUpperCase()}${p.reference ? ` · ${p.reference}` : ''}`, PAD, 13);
      text(rupees(p.amount), 500, 13, { right: true });
      y += 20;
    }
  }

  if (qr && upiLink(inv)) {
    y += 16;
    room(200);
    ctx.drawImage(qr, PAD, y, 150, 150);
    y += 60;
    text(t('Scan to pay with any UPI app'), PAD + 170, 15, { bold: true });
    y += 24;
    text(`${rupees(inv.balance)} · ${inv.owner.upi_id}`, PAD + 170, 13);
    y += 90;
  }
  return pages;
}
