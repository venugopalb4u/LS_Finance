// One headline number with its change from the previous period. Tapping opens the matching list.
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../app';

export interface Kpi { label: string; value: number; previous: number | null; format: 'money' | 'percent' | 'number'; to: string; good: 'up' | 'down' }

const show = (v: number, format: Kpi['format']) =>
  format === 'money' ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v)
    : format === 'percent' ? `${v}%` : String(v);

/** The number counts up to its value when the card appears (not for people who prefer less motion). */
function useCountUp(target: number) {
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setValue(target); return; }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const done = Math.min((now - start) / 700, 1);
      setValue(target * (1 - (1 - done) ** 3));
      if (done < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

export default function KpiCard({ kpi, onOpen }: { kpi: Kpi; onOpen?: () => void }) {
  const { t } = useApp();
  const shown = useCountUp(kpi.value);
  const change = kpi.previous === null ? 0 : Math.round((kpi.value - kpi.previous) * 100) / 100;
  const better = (change > 0) === (kpi.good === 'up');
  const Arrow = change > 0 ? ArrowUpRight : ArrowDownRight;
  const body = (
    <>
      <span className="text-sm text-muted">{t(kpi.label)}</span>
      <span className="text-xl font-extrabold text-heading sm:text-2xl">{show(kpi.format === 'percent' ? Math.round(shown * 10) / 10 : Math.round(shown), kpi.format)}</span>
      {kpi.previous !== null && (change !== 0
        ? <span className={`inline-flex flex-wrap items-center gap-1 text-xs font-semibold ${better ? 'text-good' : 'text-bad'}`}>
            <Arrow size={14} />{kpi.format === 'percent' ? `${Math.abs(change)} ${t('points')}` : show(Math.abs(change), kpi.format)} {t(change > 0 ? 'more' : 'less')}
          </span>
        : <span className="text-xs text-muted">{t('No change')}</span>)}
    </>
  );
  const cls = 'card flex flex-col items-start gap-1 !p-3 text-left';
  return onOpen ? <button className={`${cls} cursor-pointer hover:brightness-95`} onClick={onOpen}>{body}</button> : <div className={cls}>{body}</div>;
}
