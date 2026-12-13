// Getting-started steps of one module: Done, Next or Later
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { linkFor, useApp } from '../app';

interface Step { label: string; to: string; done: boolean }

export default function Checklist({ module, title }: { module: string; title: string }) {
  const { t, meta } = useApp();
  const navigate = useNavigate();
  const [steps, setSteps] = useState<Step[]>([]);
  useEffect(() => { api<Step[]>(`/steps/${module}`).then(setSteps).catch(() => {}); }, [module]);
  const done = steps.filter((s) => s.done).length;
  if (!steps.length || done === steps.length) return null;
  const next = steps.findIndex((s) => !s.done);
  return (
    <div className="card">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-base font-bold">{t(title)}: {t('Getting started')}</h2>
        <span className="text-sm text-muted">{done} / {steps.length}</span>
      </div>
      <ol className="m-0 mt-2 list-none p-0">
        {steps.map((s, i) => (
          <li key={s.label} className={`flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm ${i === next ? 'bg-brand-soft font-semibold' : ''}`}>
            {s.done ? <CheckCircle2 size={18} className="shrink-0 text-good" /> : <Circle size={18} className="shrink-0 text-muted" />}
            <span className={`flex-1 ${s.done ? 'text-muted' : ''}`}>{i + 1}. {t(s.label)}</span>
            {i === next
              ? <button className="btn-primary !px-3" onClick={() => navigate(linkFor(meta, s.to))}>{t('Next')} <ArrowRight size={15} /></button>
              : <span className="text-xs text-muted">{t(s.done ? 'Done' : 'Later')}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
