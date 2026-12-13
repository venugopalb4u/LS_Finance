// Day, month, quarter and year ranges. Quarter and year follow the Indian financial year
// (April to March) unless calendar year is chosen in My Profile.
import { iso, today } from './format';

export type Mode = 'all' | 'day' | 'month' | 'quarter' | 'year' | 'custom';
export interface Period { mode: Mode; anchor: string; from: string; to: string }

const fiscal = () => localStorage.getItem('lsf_calendar') !== 'calendar';

export function range(mode: Mode, anchor: string, useFiscal = fiscal()): { from: string; to: string; label: string } {
  const d = new Date(`${anchor}T00:00`);
  const y = d.getFullYear();
  const m = d.getMonth();
  const span = (a: Date, b: Date, label: string) => ({ from: iso(a), to: iso(b), label });
  if (mode === 'day') return span(d, d, d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }));
  if (mode === 'month') return span(new Date(y, m, 1), new Date(y, m + 1, 0), d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }));
  const start = useFiscal ? 3 : 0;
  const fy = m >= start ? y : y - 1;
  const fyLabel = useFiscal ? `FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')}` : `${fy}`;
  if (mode === 'quarter') {
    const q = Math.floor(((m - start + 12) % 12) / 3);
    return span(new Date(fy, start + q * 3, 1), new Date(fy, start + q * 3 + 3, 0), `Q${q + 1} ${fyLabel}`);
  }
  if (mode === 'year') return span(new Date(fy, start, 1), new Date(fy + 1, start, 0), fyLabel);
  return { from: '', to: '', label: '' };
}

export function shift(mode: Mode, anchor: string, step: number): string {
  const d = new Date(`${anchor}T00:00`);
  if (mode === 'day') d.setDate(d.getDate() + step);
  else { d.setDate(1); d.setMonth(d.getMonth() + step * (mode === 'quarter' ? 3 : mode === 'year' ? 12 : 1)); }
  return iso(d);
}

export const allTime = (): Period => ({ mode: 'all', anchor: today(), from: '', to: '' });
