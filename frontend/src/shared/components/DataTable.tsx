// The one table design of the application. On phones each row becomes a card.
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { useApp } from '../app';

export interface Column<T> {
  key: string;
  label: string;                 // translated here
  right?: boolean;               // amounts line up on the right
  render: (row: T) => ReactNode;
}
export type Sort = [string, 'asc' | 'desc'];

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  actions?: (row: T) => ReactNode;
  rowClass?: (row: T) => string;
  onRowClick?: (row: T) => void;
  sort?: Sort;
  onSort?: (sort: Sort) => void;
}

export default function DataTable<T>({ columns, rows, rowKey, actions, rowClass, onRowClick, sort, onSort }: Props<T>) {
  const { t } = useApp();
  return (
    <div className="table-wrap sm:rounded-2xl sm:border sm:border-line sm:bg-card">
      <table className="stack w-full border-collapse text-sm">
        <thead>
          <tr className="bg-raised text-left">
            {columns.map((c) => (
              <th key={c.key} className={`whitespace-nowrap px-3 py-2 ${c.right ? 'text-right' : ''}`}>
                {onSort ? (
                  <button className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-bold text-text"
                    onClick={() => onSort([c.key, sort?.[0] === c.key && sort[1] === 'asc' ? 'desc' : 'asc'])}>
                    {t(c.label)}{sort?.[0] === c.key && (sort[1] === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                  </button>
                ) : t(c.label)}
              </th>
            ))}
            {actions && <th className="px-3 py-2 no-print"><span className="sr-only">{t('Actions')}</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className={`border-t border-line ${onRowClick ? 'cursor-pointer' : ''} ${rowClass?.(row) ?? ''}`} onClick={onRowClick && (() => onRowClick(row))}>
              {columns.map((c) => <td key={c.key} data-label={t(c.label)} className={`px-3 py-2 ${c.right ? 'sm:text-right' : ''}`}>{c.render(row)}</td>)}
              {actions && <td data-label="" className="px-3 py-2 no-print"><div className="flex w-full flex-wrap justify-end gap-1">{actions(row)}</div></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
