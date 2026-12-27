// Rent overview: KPI cards, charts, overdue rent (with reminders), vacant flats and leases ending soon
import { Plus, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../shared/api';
import { levelOf, linkFor, useApp } from '../../shared/app';
import Checklist from '../../shared/components/Checklist';
import Dashboard from '../../shared/components/Dashboard';
import MonthDashboard from '../../shared/components/MonthDashboard';
import PageTitle from '../../shared/components/PageTitle';
import Panel from '../../shared/components/Panel';
import Tabs from '../../shared/components/Tabs';
import { day, iso, rupees } from '../../shared/format';
import { useInvoiceViewer } from '../invoices/useInvoiceViewer';

type Row = Record<string, any>;

function OverviewTab() {
  const { t, me, meta } = useApp();
  const navigate = useNavigate();
  const { button, dialog, refresh } = useInvoiceViewer('rent');
  const [overdue, setOverdue] = useState<Row[]>([]);
  const [vacant, setVacant] = useState<Row[]>([]);
  const [ending, setEnding] = useState<Row[]>([]);
  const canDues = levelOf(me, 'rent.dues') > 0;
  const canUnits = levelOf(me, 'rent.buildings') > 0;
  const canLeases = levelOf(me, 'rent.leases') > 0;

  useEffect(() => {
    if (canDues) api('/records/rent.rent_charges?size=10&f_state=overdue&sort=due_date&dir=asc').then((d) => setOverdue(d.rows)).catch(() => {});
    if (canUnits) api('/records/rent.units?size=20&f_status=vacant').then((d) => setVacant(d.rows)).catch(() => {});
    if (canLeases) {
      const limit = new Date();
      limit.setDate(limit.getDate() + 60);
      api('/records/rent.leases?size=200&f_status=active&sort=end_date&dir=asc')
        .then((d) => setEnding(d.rows.filter((r: Row) => r.end_date && r.end_date <= iso(limit)))).catch(() => {});
    }
  }, [refresh]);

  return (
    <>
      <PageTitle title={t('Rent overview')} hint={t('Billed, collected, overdue and empty flats for the period you choose.')}>
        <button className="btn" onClick={() => window.print()}><Printer size={16} /> {t('Print')}</button>
        {levelOf(me, 'rent.dues') === 2 && <button className="btn-primary" onClick={() => navigate(linkFor(meta, 'rent.rent_charges'))}><Plus size={16} /> {t('Generate dues')}</button>}
      </PageTitle>
      <div className="mb-3 empty:hidden no-print"><Checklist module="rent" title="Rent / Tenant" /></div>
      <Dashboard key={refresh} module="rent">
        {canDues && (
          <Panel title="Overdue rent" to="rent.rent_charges?f_state=overdue">
            {overdue.length === 0 && <p className="m-0 text-sm text-muted">{t('Nothing is overdue')}</p>}
            {overdue.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-sm">
                <span>{r.lease_id_label}<span className="block text-xs text-muted">{t('Due date')} {day(r.due_date)}</span></span>
                <span className="flex items-center gap-2"><strong className="money text-bad">{rupees(r.balance)}</strong><span className="no-print">{button(r.invoice_id)}</span></span>
              </div>
            ))}
          </Panel>
        )}
        {canUnits && (
          <Panel title="Vacant flats" to="rent.units?f_status=vacant">
            {vacant.length === 0 && <p className="m-0 text-sm text-muted">{t('Every flat is occupied')}</p>}
            {vacant.map((u) => <p key={u.id} className="m-0 border-t border-line py-2 text-sm">{u.building_id_label} / <strong>{u.unit_no}</strong> · {u.unit_type}</p>)}
          </Panel>
        )}
        {canLeases && ending.length > 0 && (
          <Panel title="Leases ending within 60 days" to="rent.leases">
            {ending.map((l) => <p key={l.id} className="m-0 flex justify-between gap-2 border-t border-line py-2 text-sm"><span>{l.tenant_id_label} · {l.unit_id_label}</span><strong>{day(l.end_date)}</strong></p>)}
          </Panel>
        )}
      </Dashboard>
      {dialog}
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
      {tab === 'overview' ? <OverviewTab /> : <><h1 className="m-0 mb-3 hidden text-2xl font-bold sm:block">{t('Rent / Tenant')} · {t('Month comparison')}</h1><MonthDashboard module="rent" /></>}
    </>
  );
}
