// "PDF" and "CSV" for any table. getTable fetches every row that matches the current filters.
import { Download, FileSpreadsheet } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../app';
import { csv, download, pdfBlob, tablePages, type TableData } from '../documents';

const PDF_ROWS = 1000;

export default function ExportButtons({ getTable }: { getTable: () => Promise<TableData> }) {
  const { t, toast } = useApp();
  const [busy, setBusy] = useState(false);

  const run = async (kind: 'pdf' | 'csv') => {
    setBusy(true);
    try {
      const table = await getTable();
      const name = `${table.title.replace(/[\\/:*?"<>|]+/g, '-')}.${kind}`;
      if (kind === 'csv') download(csv(table), name);
      else {
        if (table.rows.length > PDF_ROWS) {
          toast(t('The PDF holds the first 1000 rows. Narrow the period, or use CSV.'), true);
          table.rows = table.rows.slice(0, PDF_ROWS);
        }
        const { pages, landscape } = tablePages(table);
        download(await pdfBlob(pages, landscape), name);
      }
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button className="btn" disabled={busy} onClick={() => run('pdf')}><Download size={16} /> PDF</button>
      <button className="btn" disabled={busy} onClick={() => run('csv')}><FileSpreadsheet size={16} /> CSV</button>
    </>
  );
}
