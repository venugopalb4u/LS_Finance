import type { ReactNode } from 'react';

export default function PageTitle({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="m-0 text-2xl font-bold">{title}</h1>
        {hint && <p className="m-0 mt-1 text-sm text-muted">{hint}</p>}
      </div>
      <div className="flex flex-wrap gap-2 no-print">{children}</div>
    </div>
  );
}
