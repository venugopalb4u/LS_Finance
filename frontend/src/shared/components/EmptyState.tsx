import type { ReactNode } from 'react';

/** Says what belongs on an empty page and offers the next thing to do. */
export default function EmptyState({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="card py-8 text-center">
      <p className="m-0 font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{text}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}
