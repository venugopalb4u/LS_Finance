import { useApp } from '../app';

export default function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useApp();
  return <input type="search" className="input sm:!w-64" placeholder={`${t('Search')}...`} aria-label={t('Search')} value={value} onChange={(e) => onChange(e.target.value)} />;
}
