// Choose one of the colour themes. Used in the top bar and in My Profile.
import { Check, Palette } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../shared/app';
import Modal from '../shared/components/Modal';
import { THEMES } from '../shared/themes';

export function ThemeChoices() {
  const { t, accent, setAccent } = useApp();
  return (
    <div className="grid gap-2" role="radiogroup" aria-label={t('Colour theme')}>
      {THEMES.map((theme) => (
        <button key={theme.key} type="button" role="radio" aria-checked={accent === theme.key} onClick={() => setAccent(theme.key)}
          className={`btn !min-h-16 !justify-start text-left ${accent === theme.key ? '!border-2 !border-brand !bg-brand-soft' : ''}`}>
          <span className="flex shrink-0 overflow-hidden rounded-lg border border-line" aria-hidden>
            {[theme.brand, theme.accent, theme.background].map((colour, i) => <span key={i} className="block h-9 w-5" style={{ background: colour }} />)}
          </span>
          <span className="flex-1 text-base" style={{ fontFamily: `'${theme.font}', sans-serif` }}>{t(theme.name)}<span className="block text-xs font-normal text-muted">{t(theme.hint)}</span></span>
          {accent === theme.key && <Check size={20} className="text-brand" />}
        </button>
      ))}
    </div>
  );
}

export function ThemeModal({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  return (
    <Modal title={t('Colour theme')} onClose={onClose} footer={<button className="btn-primary" onClick={onClose}>{t('Done')}</button>}>
      <ThemeChoices />
      <p className="mb-0 text-xs text-muted">{t('Each theme has a day and a night version.')}</p>
    </Modal>
  );
}

export default function ThemePicker() {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn !px-3" onClick={() => setOpen(true)} aria-label={t('Colour theme')} title={t('Colour theme')}><Palette size={18} /></button>
      {open && <ThemeModal onClose={() => setOpen(false)} />}
    </>
  );
}
