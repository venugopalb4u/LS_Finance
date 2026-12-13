import { useApp } from '../app';

interface Props { page: number; size: number; total: number; onPage: (page: number) => void; onSize?: (size: number) => void }

export default function Pagination({ page, size, total, onPage, onSize }: Props) {
  const { t } = useApp();
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="ml-auto flex items-center gap-2 no-print">
      {onSize && (
        <select className="input !w-auto" value={size} onChange={(e) => onSize(Number(e.target.value))} aria-label="Rows per page">
          {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      )}
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('Back')}</button>
      <span>{page} / {pages} ({total})</span>
      <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t('Next')}</button>
    </div>
  );
}
