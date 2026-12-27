// Farm overview: KPI cards, charts, running crop seasons and credit to pay
import { Plus, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../shared/api';
import { levelOf, linkFor, pathFor, useApp } from '../../shared/app';
import Checklist from '../../shared/components/Checklist';
import Dashboard from '../../shared/components/Dashboard';
import MonthDashboard from '../../shared/components/MonthDashboard';
import PageTitle from '../../shared/components/PageTitle';
import Panel from '../../shared/components/Panel';
import Tabs from '../../shared/components/Tabs';
import { day, rupees } from '../../shared/format';

type Row = Record<string, any>;

function OverviewTab() {
  const { t, me, meta } = useApp();
  const navigate = useNavigate();
  const [seasons, setSeasons] = useState<Row[]>([]);
  const [credit, setCredit] = useState<Row[]>([]);
  const canSeasons = levelOf(me, 'farm.seasons') > 0;
  const canExpenses = levelOf(me, 'farm.expenses') > 0;

  useEffect(() => {
    if (canSeasons) api('/records/farm.seasons?size=8&f_status=active').then((d) => setSeasons(d.rows)).catch(() => {});
    if (canExpenses) api('/records/farm.transactions?size=8&sort=owed&dir=desc').then((d) => setCredit(d.rows.filter((r: Row) => Number(r.owed) > 0))).catch(() => {});
  }, []);

  return (
    <>
      <PageTitle title={t('Farm overview')} hint={t('Cost, sales and profit for the period you choose. Sales count whether or not they are paid.')}>
        <button className="btn" onClick={() => window.print()}><Printer size={16} /> {t('Print')}</button>
        {levelOf(me, 'farm.expenses') === 2 && (
          <button className="btn-primary" onClick={() => navigate(`${linkFor(meta, 'farm.transactions')}&add=1`)}><Plus size={16} /> {t('Add')} {t('expense')}</button>
        )}
      </PageTitle>
      <div className="mb-3 empty:hidden no-print"><Checklist module="farm" title="Farm" /></div>
      <Dashboard module="farm">
        {canSeasons && (
          <Panel title="Running crop seasons" to="farm.seasons">
            {seasons.length === 0 && <p className="m-0 text-sm text-muted">{t('No crop season is running')}</p>}
            {seasons.map((s) => (
              <button key={s.id} className="flex w-full cursor-pointer justify-between gap-2 border-0 border-t border-solid border-line bg-transparent px-0 py-2 text-left text-sm text-text"
                onClick={() => navigate(`${pathFor('farm.seasons')}?report=${s.id}`)}>
                <span><strong>{s.crop_id_label}</strong> · {s.field_id_label}<span className="block text-xs text-muted">{day(s.sow_date)}</span></span>
                <span className="text-right"><span className="money block">{t('Cost')} {rupees(s.cost)}</span><span className="money block">{t('Sales')} {rupees(s.revenue)}</span></span>
              </button>
            ))}
          </Panel>
        )}
        {canExpenses && (
          <Panel title="Credit to pay" to="farm.transactions">
            {credit.length === 0 && <p className="m-0 text-sm text-muted">{t('Nothing is owed on credit')}</p>}
            {credit.map((c) => (
              <div key={c.id} className="flex justify-between gap-2 border-t border-line py-2 text-sm">
                <span>{c.party || c.category_id_label}<span className="block text-xs text-muted">{c.category_id_label} · {day(c.txn_date)}</span></span>
                <span className="money font-semibold">{rupees(c.owed)}</span>
              </div>
            ))}
          </Panel>
        )}
      </Dashboard>
    </>
  );
}

/** The overview, and a month-by-month comparison of spending */
export default function Overview() {
  const { t } = useApp();
  const [tab, setTab] = useState<'overview' | 'months'>('overview');
  return (
    <>
      <Tabs tabs={[{ key: 'overview', label: t('Overview') }, { key: 'months', label: t('Month comparison') }]} active={tab} onChange={setTab} />
      {tab === 'overview' ? <OverviewTab /> : <><h1 className="m-0 mb-3 hidden text-2xl font-bold sm:block">{t('Farm')} · {t('Month comparison')}</h1><MonthDashboard module="farm" /></>}
    </>
  );
}
