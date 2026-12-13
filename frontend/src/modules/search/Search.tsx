// One box to find a person, crop or building across every page the user may open
import { Search as SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MODULES } from '../../layout/menu';
import { api } from '../../shared/api';
import { linkFor, useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import EmptyState from '../../shared/components/EmptyState';
import PageTitle from '../../shared/components/PageTitle';
import { day, rupees } from '../../shared/format';

interface Part { type: string; label: string; value: string }
interface Group { key: string; title: string; module: string; total: number; rows: { id: number; cancelled: boolean; parts: Part[] }[] }


export default function Search() {
  const { t, meta } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const text = q.trim();
    let current = true;
    const timer = setTimeout(() => {
      setParams(text ? { q: text } : {}, { replace: true });     // Back returns to the same results
      if (text.length < 2) return setGroups(null);
      api<Group[]>(`/search?q=${encodeURIComponent(text)}`)
        .then((g) => { if (current) { setGroups(g); setError(''); } })
        .catch((e) => current && setError(e.message));
    }, 350);
    return () => { current = false; clearTimeout(timer); };
  }, [q]);

  // amounts are labelled and zero amounts left out; dates carry their label too
  const describe = (parts: Part[]) => parts
    .filter((p) => p.type !== 'money' || Number(p.value) !== 0)
    .map((p) => (p.type === 'money' ? `${t(p.label)} ${rupees(p.value)}` : p.type === 'date' ? `${t(p.label)} ${day(p.value)}` : p.value))
    .join(' · ');

  const open = (key: string) => {
    const link = linkFor(meta, key);
    navigate(`${link}&q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <>
      <PageTitle title={t('Search')} hint={t('Type a person name, crop or building.')} />
      <div className="relative mb-3">
        <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input type="search" className="input !pl-10" autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Search')} placeholder={`${t('Search')}...`} />
      </div>
      {error && <Alert>{error}</Alert>}
      {q.trim().length < 2 && <EmptyState title={t('Type at least 2 letters')} />}
      {groups && q.trim().length >= 2 && groups.length === 0 && <EmptyState title={t('Nothing matches your search or filter')} />}
      {q.trim().length >= 2 && groups?.map((g) => (
        <section key={g.key} className="card mb-3">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 className="m-0 text-base font-bold">{t(MODULES.find(([m]) => m === g.module)![1])} › {t(g.title)} <span className="font-normal text-muted">({g.total})</span></h2>
            <button className="btn !min-h-8 shrink-0 whitespace-nowrap !px-2 !text-xs" onClick={() => open(g.key)}>{t('See all')}</button>
          </div>
          {g.rows.map((r) => (
            <button key={r.id} onClick={() => open(g.key)}
              className={`block w-full cursor-pointer border-0 border-t border-solid border-line bg-transparent px-0 py-2 text-left text-sm text-text ${r.cancelled ? 'line-through opacity-50' : ''}`}>
              {describe(r.parts)}
            </button>
          ))}
        </section>
      ))}
    </>
  );
}
