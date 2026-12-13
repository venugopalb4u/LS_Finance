// Form inputs with the same label, red border and message-under-the-field behaviour everywhere
import type { InputHTMLAttributes, SelectHTMLAttributes } from 'react';

interface Common { label: string; error?: string; hint?: string; required?: boolean }

function Wrap({ label, error, hint, required, children }: Common & { children: React.ReactNode }) {
  return (
    <label className="mb-3 block text-sm font-semibold">
      {label}{required && <span className="text-bad"> *</span>}
      <span className="mt-1 block">{children}</span>
      {error ? <span className="mt-1 block font-normal text-bad">{error}</span> : hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

const cls = (error?: string) => `input ${error ? 'input-error' : ''}`;

export function TextField({ label, error, hint, required, ...props }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return <Wrap label={label} error={error} hint={hint} required={required}><input className={cls(error)} aria-invalid={!!error} {...props} /></Wrap>;
}

export function SelectField({ label, error, hint, required, children, ...props }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  return <Wrap label={label} error={error} hint={hint} required={required}><select className={cls(error)} aria-invalid={!!error} {...props}>{children}</select></Wrap>;
}

export function CheckboxField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
      <input type="checkbox" className="size-5 accent-[var(--brand)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}
    </label>
  );
}
