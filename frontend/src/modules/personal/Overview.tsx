// Personal overview: KPI cards, charts, account balances and this month's budgets
import { Plus, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../shared/api';
import { levelOf, linkFor, useApp } from '../../shared/app';
import Checklist from '../../shared/components/Checklist';
import Dashboard from '../../shared/components/Dashboard';
import PageTitle from '../../shared/components/PageTitle';
import Panel from '../../shared/components/Panel';
import { rupees } from '../../shared/format';

type Row = Record<string, any>;

export default function Overview() {
  const { t, me, meta } = useApp();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<Row[]>([]);
  const [budgets, setBudgets] = useState<Row[]>([]);
  const canAccounts = levelOf(me, 'personal.accounts') > 0;
  const canBudgets = levelOf(me, 'personal.budgets') > 0;

  useEffect(() => {
    if (canAccounts) api('/records/personal.accounts?size=50').then((d) => setAccounts(d.rows)).catch(() => {});
    if (canBudgets) api('/records/personal.budgets?size=50&sort=used_pct&dir=desc').then((d) => setBudgets(d.rows)).catch(() => {});
  }, []);

  return (
    <>
      <PageTitle title={t('Personal overview')} hint={t('Where your money came from and went, for the period you choose.')}>
        <button className="btn" onClick={() => window.print()}><Printer size={16} /> {t('Print')}</button>
        {levelOf(me, 'personal.transactions') === 2 && (
          <button className="btn-primary" onClick={() => navigate(`${linkFor(meta, 'personal.transactions')}&add=1`)}><Plus size={16} /> {t('Add')} {t('entry')}</button>
        )}
      </PageTitle>
      <div className="mb-3 empty:hidden no-print"><Checklist module="personal" title="Personal" /></div>
      <Dashboard module="personal">
        {canAccounts && (
          <Panel title="Account balances" to="personal.accounts">
            {accounts.length === 0 && <p className="m-0 text-sm text-muted">{t('No records yet')}</p>}
            {accounts.map((a) => (
              <div key={a.id} className="flex justify-between gap-2 border-t border-line py-1.5 text-sm">
                <span>{a.name}{new Set(accounts.map((x) => x.owner_id)).size > 1 && ` (${a.owner_name})`}</span>
                <span className={`money font-semibold ${Number(a.balance) < 0 ? 'text-bad' : ''}`}>{rupees(a.balance)}</span>
              </div>
            ))}
          </Panel>
        )}
        {canBudgets && (
          <Panel title="Budgets this month" to="personal.budgets">
            {budgets.length === 0 && <p className="m-0 text-sm text-muted">{t('No budget set yet')}</p>}
            {budgets.map((b) => {
              const used = Number(b.used_pct);
              return (
                <div key={b.id} className="mb-2 text-sm">
                  <div className="flex flex-wrap justify-between gap-x-2">
                    <span>{b.category_id_label}{used >= 80 && <strong className={`ml-2 text-xs ${used > 100 ? 'text-bad' : 'text-warn'}`}>{t(used > 100 ? 'Over budget' : 'Nearly used')}</strong>}</span>
                    <span className="money">{rupees(b.spent)} / {rupees(b.monthly_limit)}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded bg-line">
                    <div className={`h-full ${used > 100 ? 'bg-bad' : used >= 80 ? 'bg-warn' : 'bg-brand'}`} style={{ width: `${Math.min(used, 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </Panel>
        )}
      </Dashboard>
    </>
  );
}
