// A titled box on an overview page, with a button to the full list
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { linkFor, useApp } from '../app';

export default function Panel({ title, to, children }: { title: string; to: string; children: ReactNode }) {
  const { t, meta } = useApp();
  const navigate = useNavigate();
  return (
    <div className="card chart-card">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="m-0 text-base font-bold">{t(title)}</h2>
        <button className="btn !min-h-8 !px-2 !text-xs no-print" onClick={() => navigate(linkFor(meta, to))}>{t('Open')} <ArrowRight size={13} /></button>
      </div>
      {children}
    </div>
  );
}
