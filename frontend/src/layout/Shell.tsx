// Top bar, slide-in tile menu and, on phones, the bottom bar. Only permitted pages appear.
import { FileText, Home, LogOut, Menu as MenuIcon, Plus, Search, User, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { levelOf, pathFor, useApp } from '../shared/app';
import { refreshReminder } from '../shared/phone';
import Modal, { forgetPopups } from '../shared/components/Modal';
import AppLock from './AppLock';
import LanguageSelect from './LanguageSelect';
import { menuPages, MODULES } from './menu';
import ThemeButton from './ThemeButton';
import ThemePicker from './ThemePicker';
import UserMenu from './UserMenu';

export default function Shell({ children }: { children: ReactNode }) {
  const { me, meta, t, signOut } = useApp();
  const [menu, setMenu] = useState(false);
  // the phone's daily reminder is brought up to date each time the app opens
  useEffect(() => { refreshReminder((n) => `${n} ${t('things need your attention')}`).catch(() => {}); }, []);
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const pages = menuPages(me!);
  const current = pages.find((p) => pathname === pathFor(p.key));
  const module = current?.module;

  const go = (to: string) => {
    forgetPopups();
    navigate(to, { replace: menu || adding });
    setMenu(false);
    setAdding(false);
    window.scrollTo({ top: 0 });
  };

  // "Add" offers the actions of the current module first, only where the user may edit
  const addable = (meta?.resources ?? []).filter((r) => r.create && levelOf(me, r.page) === 2 && !r.key.endsWith('categories') && r.key !== 'farm.crops'
    && (!module || module === 'shared' || module === 'admin' || r.key.startsWith(`${module}.`)));

  const tile = (key: string, label: string, icon: ReactNode, to: string) => (
    <button key={key} onClick={() => go(to)} className={`btn !min-h-16 flex-col !gap-1 !px-2 text-center ${pathname === to ? '!border-brand !bg-brand-soft' : ''}`}>
      {icon}<span>{t(label)}</span>
    </button>
  );

  const bottom = (label: string, Icon: typeof Home, onClick: () => void, active: boolean) => (
    <button onClick={onClick} className={`flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 border-0 bg-transparent text-xs font-semibold ${active ? 'text-brand' : 'text-muted'}`}>
      <Icon size={22} />{t(label)}
    </button>
  );

  return (
    <AppLock>
    <div className="min-h-dvh pb-20 sm:pb-6">
      <header className="sticky top-0 z-40 border-b-2 border-accent bg-card/95 backdrop-blur no-print">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2">
          <button className="btn !px-3 hidden sm:inline-flex" onClick={() => setMenu(true)}><MenuIcon size={18} /> {t('Menu')}</button>
          <button className="flex cursor-pointer items-center gap-2 whitespace-nowrap border-0 bg-transparent p-0 text-lg font-extrabold text-brand" onClick={() => go('/')}><img src="/logo.svg" alt="" className="h-9 w-9" />LS Finance</button>
          <div className="ml-auto flex items-center gap-2">
            <button className="btn !px-3 hidden sm:inline-flex" onClick={() => go('/search')} aria-label={t('Search')} title={t('Search')}><Search size={18} /><span className="hidden lg:inline">{t('Search')}</span></button>
            {/* on phones these three live in the account menu, to leave room for the name */}
            <div className="hidden items-center gap-2 sm:flex"><LanguageSelect /><ThemeButton /><ThemePicker /></div>
            <UserMenu />
          </div>
        </div>
      </header>

      <main key={pathname} className="page mx-auto max-w-7xl px-3 py-4">
        {/* the header above is hidden when printing, so printed pages carry the logo here */}
        <div className="print-only mb-3 items-center gap-2">
          <img src="/logo.svg" alt="" className="h-10 w-10" />
          <strong className="text-lg text-brand">LS Finance</strong>
        </div>
        {current && (
          <nav className="mb-1 text-xs text-muted no-print" aria-label="Breadcrumb">
            <button className="cursor-pointer border-0 bg-transparent p-0 text-muted underline" onClick={() => go('/')}>{t('Home')}</button>
            {' › '}{t(MODULES.find(([k]) => k === current.module)![1])}{' › '}{t(current.label)}
          </nav>
        )}
        <div key={`${me!.active_role}${pathname}${new URLSearchParams(search).get('tab') ?? ''}`}>{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)] sm:hidden no-print">
        {bottom('Home', Home, () => go('/'), pathname === '/')}
        {addable.length > 0 && bottom('Add', Plus, () => setAdding(true), adding)}
        {bottom('Search', Search, () => go('/search'), pathname === '/search')}
        {bottom('Menu', MenuIcon, () => setMenu(true), menu)}
      </nav>

      {adding && (
        <Modal title={t('Add')} onClose={() => setAdding(false)}>
          <div className="grid grid-cols-2 gap-2">
            {addable.map((r) => (
              <button key={r.key} className="btn !min-h-14 text-center" onClick={() => go(`${pathFor(r.page)}?tab=${r.key}&add=1`)}>
                <Plus size={16} />{t(r.singular)}
              </button>
            ))}
          </div>
        </Modal>
      )}

      {menu && (
        <div className="fixed inset-0 z-50 bg-black/50 no-print" onClick={() => setMenu(false)}>
          <div className="h-full w-full max-w-sm overflow-y-auto border-r border-line bg-card p-3" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <strong>{t('Menu')}</strong>
              <button className="btn !px-2" onClick={() => setMenu(false)} aria-label={t('Close')}><X size={18} /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {tile('home', 'Home', <Home size={20} />, '/')}
              {tile('search', 'Search', <Search size={20} />, '/search')}
              {tile('profile', 'My Profile', <User size={20} />, '/profile')}
            </div>
            {MODULES.map(([key, label]) => {
              const items = pages.filter((p) => p.module === key);
              return items.length > 0 && (
                <div key={key} className="mt-4">
                  <p className="mb-2 mt-0 text-xs font-bold uppercase tracking-wide text-muted">{t(label)}</p>
                  <div className="grid grid-cols-3 gap-2">{items.map((p) => tile(p.key, p.label, <FileText size={20} />, pathFor(p.key)))}</div>
                </div>
              );
            })}
            <button className="btn mt-4 w-full" onClick={signOut}><LogOut size={16} /> {t('Sign out')}</button>
          </div>
        </div>
      )}
    </div>
    </AppLock>
  );
}
