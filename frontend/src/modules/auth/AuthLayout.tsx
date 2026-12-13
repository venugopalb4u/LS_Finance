import type { ReactNode } from 'react';
import ThemeButton from '../../layout/ThemeButton';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="card w-full max-w-sm">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="" className="h-12 w-12" />
            <div>
              <h1 className="m-0 text-2xl font-extrabold text-brand">LS Finance</h1>
              <p className="m-0 text-sm text-muted">Personal · Farm · Rent</p>
            </div>
          </div>
          <ThemeButton />
        </div>
        {children}
      </div>
    </div>
  );
}
