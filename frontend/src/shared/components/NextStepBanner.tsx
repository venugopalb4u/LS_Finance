import { ArrowRight } from 'lucide-react';
import { useApp } from '../app';

export default function NextStepBanner({ text, onNext, onSkip }: { text: string; onNext: () => void; onSkip: () => void }) {
  const { t } = useApp();
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand bg-brand-soft p-3 no-print">
      <p className="m-0 text-sm font-semibold">{t('Saved')}. {t(text)}</p>
      <div className="flex gap-2">
        <button className="btn-primary" onClick={onNext}>{t('Next')} <ArrowRight size={16} /></button>
        <button className="btn" onClick={onSkip}>{t('Not now')}</button>
      </div>
    </div>
  );
}
