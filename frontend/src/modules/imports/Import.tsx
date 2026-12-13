// Import from Excel in three steps: download the template, choose the filled file, check and import
import { ArrowRight, Download } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { MODULES } from '../../layout/menu';
import { api } from '../../shared/api';
import { levelOf, linkFor, useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import EmptyState from '../../shared/components/EmptyState';
import { SelectField } from '../../shared/components/Fields';
import PageTitle from '../../shared/components/PageTitle';

interface Result { headers: string[]; preview: { row: number; values: string[]; error: string | null }[]; ok_rows: number; errors: { row: number; message: string }[]; imported: boolean }

function Step({ number, title, active, children }: { number: number; title: string; active: boolean; children: ReactNode }) {
  return (
    <div className={`card mb-3 ${active ? '!border-brand' : ''}`}>
      <h2 className="m-0 mb-2 flex items-center gap-2 text-base font-bold">
        <span className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-sm ${active ? 'bg-brand text-brand-text' : 'bg-line'}`}>{number}</span>{title}
      </h2>
      {children}
    </div>
  );
}

export default function Import() {
  const { t, me, meta, toast } = useApp();
  const navigate = useNavigate();
  const choices = (meta?.resources ?? []).filter((r) => r.importable && levelOf(me, r.page) === 2);
  const [key, setKey] = useState(choices[0]?.key ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  if (levelOf(me, 'import') < 2 || !choices.length) return <EmptyState title={t('You do not have access')} />;
  const reset = () => { setFile(null); setResult(null); setError(''); setInputKey((v) => v + 1); };

  const download = async () => {
    try {
      const url = URL.createObjectURL(await api<Blob>(`/import/${key}/template`, { blob: true }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${key}-template.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const send = async (chosen: File, commit: boolean) => {
    const form = new FormData();
    form.append('file', chosen);
    setBusy(true);
    setError('');
    try {
      const r = await api<Result>(`/import/${key}?commit=${commit}`, { form });
      setResult(r);
      if (commit) toast(`${t('Rows imported')}: ${r.ok_rows}`);
    } catch (e) {
      setError((e as Error).message);
      if (!commit) setResult(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageTitle title={t('Import from Excel')} hint={t('Load existing records instead of typing them one by one.')} />
      <Step number={1} title={t('Choose what to import and download the template')} active={!file}>
        <SelectField label={t('Records')} value={key} onChange={(e) => { setKey(e.target.value); reset(); }}>
          {choices.map((r) => <option key={r.key} value={r.key}>{t(MODULES.find(([m]) => r.key.startsWith(`${m}.`))![1])}: {t(r.title)}</option>)}
        </SelectField>
        <button className="btn" onClick={download}><Download size={16} /> {t('Download template')}</button>
        <p className="mb-0 text-xs text-muted">{t('Fill the first sheet. The second sheet lists the allowed values. Add accounts, buildings or farms before importing records that use them.')}</p>
      </Step>
      <Step number={2} title={t('Choose the filled file')} active={!result}>
        <input key={inputKey} type="file" accept=".xlsx" className="block w-full" aria-label={t('Choose the filled file')}
          onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setResult(null); if (f) send(f, false); }} />
      </Step>
      <Step number={3} title={t('Check and import')} active={!!result && !result.imported}>
        {error && <Alert>{error}</Alert>}
        {!result && !error && <p className="m-0 text-sm text-muted">{t(busy ? 'Checking...' : 'The preview appears here. Nothing is saved until you press Import.')}</p>}
        {result && !result.imported && (
          <>
            <p className="mt-0 font-semibold">
              <span className="text-good">{t('Rows ready')}: {result.ok_rows}</span>
              {result.errors.length > 0 && <span className="ml-3 text-bad">{t('Rows with errors')}: {result.errors.length}</span>}
            </p>
            {result.errors.map((e) => <p key={e.row} className="my-1 text-sm text-bad">{t('Row')} {e.row}: {e.message}</p>)}
            <div className="table-wrap mt-2">
              <table className="w-full border-collapse text-xs">
                <thead><tr className="text-left"><th className="border border-line px-2 py-1">{t('Row')}</th>{result.headers.map((h) => <th key={h} className="border border-line px-2 py-1">{h}</th>)}</tr></thead>
                <tbody>
                  {result.preview.map((r) => (
                    <tr key={r.row} className={r.error ? 'text-bad' : ''}>
                      <td className="border border-line px-2 py-1">{r.row}</td>
                      {r.values.map((v, i) => <td key={i} className="border border-line px-2 py-1">{v.replace(/ 00:00:00$/, '')}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button className="btn" onClick={reset}>{t('Cancel')}</button>
              <button className="btn-primary" disabled={busy || result.errors.length > 0 || !result.ok_rows} onClick={() => send(file!, true)}>{t('Import')} {result.ok_rows}</button>
              {result.errors.length > 0 && <span className="text-sm text-muted">{t('Correct the file and choose it again.')}</span>}
            </div>
          </>
        )}
        {result?.imported && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="m-0 w-full font-semibold text-good">{t('Rows imported')}: {result.ok_rows}</p>
            <button className="btn-primary" onClick={() => navigate(linkFor(meta, key))}>{t('See the records')} <ArrowRight size={16} /></button>
            <button className="btn" onClick={reset}>{t('Import another file')}</button>
          </div>
        )}
      </Step>
    </>
  );
}
