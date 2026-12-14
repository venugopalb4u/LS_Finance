// Credit purchases by dealer: bought, paid and still owed, with each purchase. PDF and CSV included.
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import ExportButtons from '../../shared/components/ExportButtons';
import Modal from '../../shared/components/Modal';
import OwnerFilter from '../../shared/components/OwnerFilter';
import type { TableData } from '../../shared/documents';
import { day, rupees } from '../../shared/format';

interface Dealer { party: string; bought: number; paid: number; owed: number }
interface Entry { txn_date: string; amount: number; paid_amount: number; owed: number; note: string | null }
interface Statement { dealers: Dealer[]; entries: Entry[] }

export default function DealerStatement({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  const [owner, setOwner] = useState('');
  const [party, setParty] = useState('');
  const [data, setData] = useState<Statement | null>(null);
  const [error, setError] = useState('');
  const query = (p: string) => `/dealer-statement?party=${encodeURIComponent(p)}${owner ? `&owner=${owner}` : ''}`;
  useEffect(() => {
    let current = true;
    api<Statement>(query(party)).then((d) => current && setData(d)).catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [party, owner]);

  const table = async (): Promise<TableData> => {
    if (party) {
      const d = await api<Statement>(query(party));
      const total = d.entries.reduce((s, e) => s + e.owed, 0);
      return { title: `${t('Dealer statement')} - ${party}`, subtitle: t('Credit purchases'), columns: [{ label: t('Date') }, { label: t('Note') }, { label: t('Bought'), right: true }, { label: t('Paid'), right: true }, { label: t('Owed'), right: true }],
        rows: d.entries.map((e) => [day(e.txn_date), e.note ?? '', e.amount, e.paid_amount, e.owed]), money: [false, false, true, true, true], footer: [`${t('Still owed')}: ${rupees(total)}`] };
    }
    const d = await api<Statement>(query(''));
    return { title: t('Dealer statement'), subtitle: t('Credit purchases'), columns: [{ label: t('Dealer') }, { label: t('Bought'), right: true }, { label: t('Paid'), right: true }, { label: t('Owed'), right: true }],
      rows: d.dealers.map((x) => [x.party, x.bought, x.paid, x.owed]), money: [false, true, true, true], footer: [`${t('Still owed')}: ${rupees(d.dealers.reduce((s, x) => s + x.owed, 0))}`] };
  };

  const owed = (data?.dealers ?? []).reduce((s, d) => s + d.owed, 0);
  return (
    <Modal title={party ? `${t('Dealer statement')}: ${party}` : t('Dealer statement')} onClose={onClose}
      footer={<>{party && <button className="btn" onClick={() => setParty('')}>{t('Back')}</button>}<ExportButtons getTable={table} /><button className="btn-primary" onClick={onClose}>{t('Done')}</button></>}>
      <div className="mb-2"><OwnerFilter modules={['farm']} value={owner} onChange={(v) => { setOwner(v); setParty(''); }} /></div>
      {error && <p className="text-bad">{error}</p>}
      {data && !party && (
        data.dealers.length === 0 ? <p className="m-0 text-muted">{t('No credit purchases yet. Tick "Bought on credit" when adding an expense.')}</p> : (
          <>
            {data.dealers.map((d) => (
              <button key={d.party} className="card mb-2 flex w-full cursor-pointer flex-col items-stretch gap-0.5 text-left" onClick={() => setParty(d.party)}>
                <span className="flex justify-between gap-2 font-semibold"><span>{d.party}</span><span className={`money ${d.owed > 0 ? 'text-bad' : 'text-good'}`}>{rupees(d.owed)}</span></span>
                <span className="text-xs text-muted">{t('Bought')} {rupees(d.bought)} · {t('Paid')} {rupees(d.paid)}</span>
              </button>
            ))}
            <p className="mb-0 font-bold">{t('Still owed')}: <span className="money">{rupees(owed)}</span></p>
          </>
        )
      )}
      {data && party && (
        <>
          {data.entries.map((e, i) => (
            <p key={i} className="my-1 flex justify-between gap-2 border-b border-line pb-1 text-sm">
              <span>{day(e.txn_date)}{e.note ? ` · ${e.note}` : ''}</span>
              <span className="money">{rupees(e.amount)} <span className="text-muted">/ {rupees(e.paid_amount)}</span> <strong className={e.owed > 0 ? 'text-bad' : ''}>{rupees(e.owed)}</strong></span>
            </p>
          ))}
          <p className="mb-0 mt-2 text-xs text-muted">{t('Bought')} / {t('Paid')} / {t('Owed')}. {t('Use Pay credit on the expense to record a payment.')}</p>
        </>
      )}
    </Modal>
  );
}
