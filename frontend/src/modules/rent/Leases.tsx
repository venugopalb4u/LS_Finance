// Leases: advance, other dues and the guided move out
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { levelOf, useApp } from '../../shared/app';
import RecordPage from '../../shared/components/RecordPage';
import MoveOutDialog from './MoveOutDialog';

export default function Leases() {
  const { t, me } = useApp();
  const [leaving, setLeaving] = useState<Record<string, any> | null>(null);
  const [refresh, setRefresh] = useState(0);
  return (
    <>
      <RecordPage page="rent.leases" refresh={refresh} rowExtras={(_, row) => row.status === 'active' && levelOf(me, 'rent.leases') === 2 && (
        <button className="btn !px-2.5" onClick={() => setLeaving(row)}><LogOut size={16} /> {t('Move out')}</button>
      )} />
      {leaving && <MoveOutDialog lease={leaving} onClose={() => setLeaving(null)} onDone={() => { setLeaving(null); setRefresh((v) => v + 1); }} />}
    </>
  );
}
