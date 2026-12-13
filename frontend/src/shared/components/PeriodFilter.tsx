import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../app';
import { allTime, range, shift, type Mode, type Period } from '../period';
import { today } from '../format';

export { allTime, type Period };

const MODES: [Mode, string][] = [['all', 'All time'], ['day', 'Day'], ['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year'], ['custom', 'Date range']];

export default function PeriodFilter({ value, onChange, modes }: { value: Period; onChange: (p: Period) => void; modes?: Mode[] }) {
  const { t } = useApp();
  const pick = (mode: Mode, anchor: string) => {
    if (mode === 'custom') return onChange({ mode, anchor, from: value.from || today(), to: value.to || today() });
    const r = range(mode, anchor);
    onChange({ mode, anchor, from: r.from, to: r.to });
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select className="input !w-auto" value={value.mode} onChange={(e) => pick(e.target.value as Mode, today())} aria-label="Period">
        {MODES.filter(([v]) => !modes || modes.includes(v)).map(([v, label]) => <option key={v} value={v}>{t(label)}</option>)}
      </select>
      {value.mode === 'custom' && (
        <>
          <input type="date" className="input !w-auto" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} aria-label="From" />
          <input type="date" className="input !w-auto" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} aria-label="To" />
        </>
      )}
      {!['all', 'custom'].includes(value.mode) && (
        <div className="flex items-center gap-1">
          <button className="btn !px-2" onClick={() => pick(value.mode, shift(value.mode, value.anchor, -1))} aria-label="Previous"><ChevronLeft size={18} /></button>
          <span className="min-w-28 text-center text-sm font-semibold">{range(value.mode, value.anchor).label}</span>
          <button className="btn !px-2" onClick={() => pick(value.mode, shift(value.mode, value.anchor, 1))} aria-label="Next"><ChevronRight size={18} /></button>
        </div>
      )}
    </div>
  );
}
