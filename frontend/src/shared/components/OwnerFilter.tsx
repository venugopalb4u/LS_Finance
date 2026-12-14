// "Owner" choice for overviews and reports: all owners you may see, or just one. Shown only when there is more than one.
import { useApp } from '../app';

export const ownersFor = (meta: ReturnType<typeof useApp>['meta'], modules: string[]) => {
  const seen = new Map<number, string>();
  for (const m of modules) for (const o of meta?.owners[m] ?? []) seen.set(o.id, o.full_name);
  return [...seen].map(([id, full_name]) => ({ id, full_name }));
};

export default function OwnerFilter({ modules, value, onChange }: { modules: string[]; value: string; onChange: (v: string) => void }) {
  const { t, meta } = useApp();
  const owners = ownersFor(meta, modules);
  if (owners.length < 2) return null;
  return (
    <select className="input !w-auto" value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('Owner')}>
      <option value="">{t('All owners')}</option>
      {owners.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
    </select>
  );
}
