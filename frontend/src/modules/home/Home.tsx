// Home: needs attention, getting-started steps and tiles to every permitted page
import { serverText } from '../../i18n/server';
import { AlertTriangle, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { menuPages, MODULES } from '../../layout/menu';
import { api } from '../../shared/api';
import { levelOf, linkFor, pathFor, useApp } from '../../shared/app';
import Dashboard from '../../shared/components/Dashboard';
import EmptyState from '../../shared/components/EmptyState';
import PageTitle from '../../shared/components/PageTitle';
import Checklist from '../../shared/components/Checklist';

interface Attention { level: string; text: string; to: string }

export default function Home() {
  const { me, meta, t } = useApp();
  const navigate = useNavigate();
  const [attention, setAttention] = useState<Attention[]>([]);
  const pages = menuPages(me!);
  useEffect(() => { api<Attention[]>('/attention').then(setAttention).catch(() => {}); }, []);

  return (
    <>
      <PageTitle title={`${t('Welcome')}, ${me!.full_name}`} hint={t('Follow the highlighted step, or choose a page below.')} />
      {pages.length === 0 && <EmptyState title={t('No pages have been given to you yet.')} text={t('Ask the Admin to give you access.')} />}
      {attention.length > 0 && (
        <div className="card mb-3">
          <h2 className="m-0 mb-2 text-base font-bold">{t('Needs attention')}</h2>
          {attention.map((a, i) => (
            <button key={i} className="btn mb-1 w-full !justify-start text-left" onClick={() => navigate(linkFor(meta, a.to))}>
              {a.level === 'high' ? <AlertTriangle size={16} className="shrink-0 text-bad" /> : <Clock size={16} className="shrink-0 text-warn" />}{serverText(a.text)}
            </button>
          ))}
        </div>
      )}
      {['personal', 'farm', 'rent'].some((m) => levelOf(me, `${m}.overview`) > 0) && <div className="mb-3"><Dashboard module="home" /></div>}
      <div className="grid gap-3 lg:grid-cols-3">
        {MODULES.slice(0, 3).filter(([m]) => pages.some((p) => p.module === m)).map(([m, label]) => <Checklist key={m} module={m} title={label} />)}
      </div>
      {MODULES.map(([key, label]) => {
        const items = pages.filter((p) => p.module === key);
        return items.length > 0 && (
          <section key={key} className="mt-4">
            <h2 className="m-0 mb-2 text-sm font-bold uppercase tracking-wide text-muted">{t(label)}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((p) => <button key={p.key} className="btn !min-h-16 text-center" onClick={() => navigate(pathFor(p.key))}>{t(p.label)}</button>)}
            </div>
          </section>
        );
      })}
    </>
  );
}
