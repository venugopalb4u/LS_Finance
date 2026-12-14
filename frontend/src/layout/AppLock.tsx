// The app lock of the Android app: asks for fingerprint, face or screen lock on opening and after a short time away.
import { Lock } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useApp } from '../shared/app';
import { lockOn, unlock } from '../shared/phone';

const AWAY_MS = 60_000;

export default function AppLock({ children }: { children: ReactNode }) {
  const { t, me } = useApp();
  const [locked, setLocked] = useState(lockOn);
  const open = useCallback(async () => { if (await unlock(t('Open LS Finance'))) setLocked(false); }, [t]);

  useEffect(() => { if (locked && me) open(); }, [locked, !!me]);
  useEffect(() => {
    let left = 0;
    const change = () => {
      if (document.hidden) left = Date.now();
      else if (lockOn() && left && Date.now() - left > AWAY_MS) setLocked(true);
    };
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);

  if (!locked || !me) return <>{children}</>;
  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-[var(--bg)] p-6 text-center">
      <Lock size={48} className="text-brand" />
      <h1 className="m-0 text-xl font-bold">LS Finance</h1>
      <p className="m-0 text-muted">{t('The app is locked.')}</p>
      <button className="btn-primary" onClick={open}>{t('Unlock')}</button>
    </div>
  );
}
