// A page with one tab per kind of record. Module pages are built from this.
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../app';
import PageTitle from './PageTitle';
import RecordList, { type ListExtensions } from './RecordList';
import Tabs from './Tabs';

type Props = ListExtensions & { page: string; tabTitle?: (key: string, title: string) => string; headerExtra?: ReactNode };

export default function RecordPage({ page, tabTitle, headerExtra, ...list }: Props) {
  const { me, meta, t } = useApp();
  const [params, setParams] = useSearchParams();
  const tabs = meta?.resources.filter((r) => r.page === page) ?? [];
  const active = tabs.find((r) => r.key === params.get('tab')) ?? tabs[0];
  if (!active) return null;
  return (
    <>
      <PageTitle title={t(me!.pages.find((p) => p.key === page)?.label ?? active.title)}>{headerExtra}</PageTitle>
      {tabs.length > 1 && (
        <Tabs tabs={tabs.map((r) => ({ key: r.key, label: t(tabTitle?.(r.key, r.title) ?? r.title) }))} active={active.key}
          onChange={(key) => setParams({ tab: key }, { replace: true })} />
      )}
      <RecordList key={active.key} res={active} {...list} />
    </>
  );
}
