// The person's button in the top bar: opens a small menu with "Act as" (when they hold several roles),
// My Profile and Sign out. "Act as" is enforced by the server on every request.
import { Check, ChevronDown, Languages, LogOut, Moon, Palette, Sun, User, UserCog } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../shared/app';
import { api } from '../shared/api';
import { ThemeModal } from './ThemePicker';

export default function UserMenu() {
  const { t, me, switchRole, signOut, lang, setLang, theme, toggleTheme, reload } = useApp();
  const [picking, setPicking] = useState(false);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  if (!me) return null;

  // for an Admin the first choice is Admin itself (everything); for others it is all their roles together
  const admin = me.roles.find((r) => r.key === 'ADMIN');
  const others = me.roles.filter((r) => r !== admin);
  const choices: { id: number | null; name: string }[] = [{ id: null, name: admin ? admin.name : t('All my roles') }, ...others];
  const several = me.roles.length >= 2;
  const current = choices.find((c) => c.id === me.active_role) ?? choices[0];

  const choose = async (id: number | null) => {
    setOpen(false);
    if (id === me.active_role) return;
    await switchRole(id);
    navigate('/');
  };
  const changeLanguage = async () => {
    const next = lang === 'en' ? 'te' : 'en';
    setLang(next);
    await api('/me', { method: 'PUT', body: { full_name: me.full_name, upi_id: me.upi_id ?? '', language: next } }).catch(() => {});
    reload();
  };
  const item = 'flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-base text-text hover:bg-raised';

  return (
    <div ref={box} className="relative">
      <button className={`btn !px-3 ${several && me.active_role ? '!border-brand !bg-brand-soft' : ''}`} onClick={() => setOpen(!open)}
        aria-haspopup="menu" aria-expanded={open} aria-label={t('Account menu')} title={t('Account menu')}>
        <User size={18} />
        <span className="hidden text-left leading-tight md:block">
          {me.full_name}{several && <span className="block text-xs font-normal text-muted">{current.name}</span>}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="menu" className="card motion-pop absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-1.5rem)] !p-2 shadow-xl">
          <p className="m-0 px-3 pb-1 pt-1 text-sm font-semibold text-heading">{me.full_name}<span className="block text-xs font-normal text-muted">{me.username}</span></p>
          {several && (
            <div className="border-t border-line py-1" role="group" aria-label={t('Act as')}>
              <p className="m-0 flex items-center gap-1.5 px-3 py-1 text-xs font-semibold uppercase text-muted"><UserCog size={14} />{t('Act as')}</p>
              {choices.map((c) => (
                <button key={c.id ?? 'all'} role="menuitemradio" aria-checked={c.id === me.active_role || (c.id === null && !me.active_role)} className={item} onClick={() => choose(c.id)}>
                  <span className="flex-1 font-semibold">{c.name}</span>
                  {(c.id === me.active_role || (c.id === null && !me.active_role)) && <Check size={18} className="text-brand" />}
                </button>
              ))}
            </div>
          )}
          <div className="border-t border-line py-1 sm:hidden">
            <button role="menuitem" className={item} onClick={changeLanguage}><Languages size={18} /><span className="flex-1">{lang === 'en' ? 'తెలుగు' : 'English'}</span></button>
            <button role="menuitem" className={item} onClick={toggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}{t(theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode')}</button>
            <button role="menuitem" className={item} onClick={() => { setOpen(false); setPicking(true); }}><Palette size={18} />{t('Colour theme')}</button>
          </div>
          <div className="border-t border-line pt-1">
            <button role="menuitem" className={item} onClick={() => { setOpen(false); navigate('/profile'); }}><User size={18} />{t('My Profile')}</button>
            <button role="menuitem" className={item} onClick={() => { setOpen(false); signOut(); }}><LogOut size={18} />{t('Sign out')}</button>
          </div>
        </div>
      )}
      {picking && <ThemeModal onClose={() => setPicking(false)} />}
    </div>
  );
}
