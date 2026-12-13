// The signed-in user, screen definitions, language, theme and toast messages
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import te from '../i18n/te';
import { api, ApiError, token } from './api';
import { applyAccent, savedAccent, type Accent } from './themes';

export interface FieldDef {
  name: string; label: string; type: string; required: boolean; options: [string, string][]; ref: string;
  default: unknown; hint: string; form: boolean; list: boolean; step: number; when_kind: string;
}
export interface ActionDef {
  key: string; label: string; fields: FieldDef[]; when: [string, string[]] | null; confirm: string; row: boolean; custom: boolean;
}
export interface ResourceDef {
  key: string; page: string; title: string; singular: string; hint: string; date: boolean; create: boolean; edit: boolean;
  delete: boolean; soft: boolean; importable: boolean; attachments: boolean; steps: string[]; next: [string, string] | [];
  choices: Record<string, [string, string][]>; split: string[];
  actions: ActionDef[]; fields: FieldDef[]; computed: { name: string; label: string; type: string }[]; filters: string[];
}
export interface Me {
  id: number; username: string; full_name: string; language: 'en' | 'te'; upi_id: string | null;
  must_change_password: boolean; is_admin: boolean; levels: Record<string, number>;
  pages: { key: string; module: string; label: string }[];
  roles: { id: number; key: string; name: string }[]; active_role: number | null; theme: Accent;
}
interface Meta { resources: ResourceDef[]; owners: Record<string, { id: number; full_name: string }[]> }

interface App {
  me: Me | null; meta: Meta | null; loading: boolean; offline: boolean;
  signIn: (newToken: string) => Promise<void>; signOut: () => void; reload: () => Promise<void>;
  switchRole: (roleId: number | null) => Promise<void>;
  t: (s: string) => string; lang: 'en' | 'te'; setLang: (l: 'en' | 'te') => void;
  theme: 'light' | 'dark'; toggleTheme: () => void;
  accent: Accent; setAccent: (a: Accent) => void;
  toast: (message: string, bad?: boolean) => void; message: { text: string; bad: boolean } | null;
}

const Context = createContext<App>(null as unknown as App);
export const useApp = () => useContext(Context);

export function AppProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(!!token.get());
  const [offline, setOffline] = useState(false);
  const [lang, setLangState] = useState<'en' | 'te'>((localStorage.getItem('lsf_lang') as 'te') || 'en');
  const [theme, setTheme] = useState<'light' | 'dark'>(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
  const [message, setMessage] = useState<App['message']>(null);
  const [accent, setAccentState] = useState<Accent>(savedAccent);
  useEffect(() => { applyAccent(accent); }, [accent]);

  const setLang = (l: 'en' | 'te') => { localStorage.setItem('lsf_lang', l); document.documentElement.lang = l; setLangState(l); };

  const reload = useCallback(async () => {
    if (!token.get()) { setMe(null); setMeta(null); setLoading(false); return; }
    try {
      const user = await api<Me>('/me');
      const screens = user.must_change_password ? null : await api<Meta>('/meta');
      setMe(user);
      setMeta(screens);
      setOffline(false);
    } catch (e) {
      // a dead server must not look like a sign-out: show the retry screen instead
      if (e instanceof ApiError && e.status === 0) setOffline(true);
      else setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { if (me) setLang(me.language); }, [me?.language]);
  useEffect(() => { if (me?.theme) setAccentState(me.theme); }, [me?.theme]);
  useEffect(() => {
    const out = () => { setMe(null); setMeta(null); };
    // permissions may have changed while the app was open
    const focus = () => { if (token.get()) reload(); };
    window.addEventListener('signed-out', out);
    window.addEventListener('focus', focus);
    return () => { window.removeEventListener('signed-out', out); window.removeEventListener('focus', focus); };
  }, [reload]);
  useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(theme);
  }, [theme]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), message.bad ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [message]);

  const value: App = {
    me, meta, loading, offline, reload, lang, setLang, theme, message,
    signIn: async (newToken) => { token.set(newToken); await reload(); },
    signOut: () => { token.set(null); setMe(null); setMeta(null); },
    switchRole: async (roleId) => {
      if (roleId) localStorage.setItem('lsf_role', String(roleId));
      else localStorage.removeItem('lsf_role');
      await reload();
    },
    t: (s) => (lang === 'te' ? te[s] ?? s : s),
    toggleTheme: () => setTheme((v) => { const next = v === 'dark' ? 'light' : 'dark'; localStorage.setItem('lsf_theme', next); return next; }),
    toast: (text, bad = false) => setMessage({ text, bad }),
    accent,
    setAccent: (a) => {
      setAccentState(a);
      if (!me) return;
      setMe({ ...me, theme: a });
      api('/me', { method: 'PUT', body: { full_name: me.full_name, upi_id: me.upi_id ?? '', language: me.language, theme: a } }).catch(() => {});
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const levelOf = (me: Me | null, page: string) => me?.levels[page] ?? 0;
export const pathFor = (page: string) => `/p/${page}`;

// "rent.units" or "rent.invoices?f_state=overdue" -> the page (tab) that shows it
export function linkFor(meta: Meta | null, to: string): string {
  const [key, query] = to.split('?');
  const res = meta?.resources.find((r) => r.key === key);
  if (!res) return pathFor(key);
  return `${pathFor(res.page)}?tab=${key}${query ? `&${query}` : ''}`;
}
