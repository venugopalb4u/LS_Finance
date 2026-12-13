// PDF, print and CSV helpers shared by invoices, receipts, lists and reports.
// Pages are drawn on a canvas with the device's own fonts, so ₹ and Telugu come out right.

import { Capacitor } from '@capacitor/core';
import { documentColour } from './themes';

export const A4 = { w: 794, h: 1123 };
export const PAD = 48;
export const FONT = 'Arial, "Noto Sans", "Noto Sans Telugu", sans-serif';

// The LS Finance logo, loaded once so the synchronous page drawing below can use it. If it has not loaded yet, pages are drawn without it.
const logo = new Image();
logo.src = '/logo.svg';
export function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): boolean {
  if (!logo.complete || !logo.naturalWidth) return false;
  ctx.drawImage(logo, x, y, size, size);
  return true;
}

export function newCanvas(w: number, h: number, scale = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  return { canvas, ctx };
}

export function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= max) { line = next; continue; }
    if (line) lines.push(line);
    while (ctx.measureText(word).width > max && word.length > 1) {
      let i = word.length - 1;
      while (i > 1 && ctx.measureText(word.slice(0, i)).width > max) i--;
      lines.push(word.slice(0, i));
      word = word.slice(i);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export async function pdfBlob(pages: HTMLCanvasElement[], landscape = false): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const [w, h] = landscape ? [A4.h, A4.w] : [A4.w, A4.h];
  const orientation = landscape ? 'landscape' : 'portrait';
  const pdf = new jsPDF({ unit: 'px', format: [w, h], orientation, hotfixes: ['px_scaling'] });
  pages.forEach((canvas, i) => {
    if (i) pdf.addPage([w, h], orientation);
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h);
  });
  return pdf.output('blob');
}

export async function download(blob: Blob, name: string) {
  if (Capacitor.isNativePlatform()) {
    // a phone has no downloads bar in the app: save the file, then offer it to WhatsApp, Drive, Files and so on
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const data = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.readAsDataURL(blob);
    });
    const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
    await Share.share({ title: name, url: uri });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Prints only the drawn pages, not the screen behind them. */
export async function printPages(pages: HTMLCanvasElement[]) {
  document.getElementById('print-root')?.remove();
  const root = document.createElement('div');
  root.id = 'print-root';
  for (const canvas of pages) {
    const img = new Image();
    img.src = canvas.toDataURL('image/png');
    await img.decode();
    root.appendChild(img);
  }
  document.body.appendChild(root);
  document.body.classList.add('printing-document');
  window.addEventListener('afterprint', () => { root.remove(); document.body.classList.remove('printing-document'); }, { once: true });
  window.print();
}

// ---- Tables ----

export interface TableData {
  title: string;
  subtitle: string;
  columns: { label: string; right?: boolean }[];
  rows: (string | number)[][];       // numbers stay numbers in CSV
  money: boolean[];                  // which columns are rupee amounts
  footer?: string[];                 // totals lines under the table
}

const rupee = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const cellText = (t: TableData, value: string | number, column: number) => (t.money[column] && value !== '' ? rupee.format(Number(value)) : String(value));

export function csv(table: TableData): Blob {
  const cell = (v: string | number) => {
    let s = String(v);
    // text that starts like a formula would be run by Excel
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [table.columns.map((c) => c.label), ...table.rows].map((row) => row.map(cell).join(','));
  return new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });      // BOM: Excel reads Telugu
}

export function tablePages(table: TableData): { pages: HTMLCanvasElement[]; landscape: boolean } {
  const landscape = table.columns.length > 6;
  const [width, height] = landscape ? [A4.h, A4.w] : [A4.w, A4.h];
  const pad = 36;
  const size = table.columns.length > 9 ? 10 : 12;
  const pages: HTMLCanvasElement[] = [];
  let ctx!: CanvasRenderingContext2D;
  let y = 0;

  // column widths follow the longest text in each column, within limits
  const longest = table.columns.map((c, i) => Math.max(c.label.length, ...table.rows.slice(0, 200).map((r) => cellText(table, r[i], i).length)));
  const weights = longest.map((n) => Math.min(Math.max(n, 6), 30));
  const total = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => ((width - pad * 2) * w) / total);

  const font = (bold = false, px = size) => { ctx.font = `${bold ? 'bold ' : ''}${px}px ${FONT}`; };
  const line = () => { ctx.strokeStyle = '#d1d5db'; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(width - pad, y); ctx.stroke(); };
  const drawRow = (cells: string[], bold = false) => {
    font(bold);
    const wrapped = cells.map((c, i) => wrap(ctx, c, widths[i] - 8));
    const rows = Math.max(...wrapped.map((w) => w.length));
    let x = pad;
    wrapped.forEach((lines, i) => {
      const right = table.columns[i].right;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillStyle = '#111827';
      lines.forEach((text, n) => ctx.fillText(text, right ? x + widths[i] - 4 : x + 4, y + (n + 1) * (size + 3)));
      x += widths[i];
    });
    y += rows * (size + 3) + 6;
    line();
  };
  const newPage = () => {
    const page = newCanvas(width, height, 1.6);
    ctx = page.ctx;
    pages.push(page.canvas);
    y = pad;
    ctx.textAlign = 'left';
    const titleX = drawLogo(ctx, pad, y - 6, 42) ? pad + 54 : pad;
    font(true, 18);
    ctx.fillStyle = documentColour();
    ctx.fillText(table.title, titleX, (y += 16));
    font(false, 11);
    ctx.fillStyle = '#4b5563';
    ctx.fillText(table.subtitle, titleX, (y += 18));
    y += 12;
    drawRow(table.columns.map((c) => c.label), true);
  };

  newPage();
  for (const row of table.rows) {
    if (y > height - pad - 40) newPage();
    drawRow(row.map((v, i) => cellText(table, v, i)));
  }
  for (const text of table.footer ?? []) {
    if (y > height - pad - 30) newPage();
    font(true, 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#111827';
    ctx.fillText(text, width - pad, (y += 20));
  }
  pages.forEach((canvas, i) => {
    const c = canvas.getContext('2d')!;
    c.font = `10px ${FONT}`;
    c.textAlign = 'right';
    c.fillStyle = '#6b7280';
    c.fillText(`${i + 1} / ${pages.length}`, width - pad, height - 16);
  });
  return { pages, landscape };
}
