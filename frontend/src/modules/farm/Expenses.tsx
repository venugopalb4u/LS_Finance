// Farm expenses, credit and categories
import { Landmark } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../shared/app';
import RecordPage from '../../shared/components/RecordPage';
import DealerStatement from './DealerStatement';

export default function Expenses() {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <RecordPage page="farm.expenses" headerExtra={<button className="btn" onClick={() => setOpen(true)}><Landmark size={16} /> {t('Dealer statement')}</button>} />
      {open && <DealerStatement onClose={() => setOpen(false)} />}
    </>
  );
}
