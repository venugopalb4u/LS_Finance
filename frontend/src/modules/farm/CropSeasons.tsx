// Crop seasons and crop list, with the crop report and the season comparison
import { BarChart3 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../../shared/app';
import RecordPage from '../../shared/components/RecordPage';
import CropCompare from './CropCompare';
import CropReport from './CropReport';

export default function CropSeasons() {
  const { t } = useApp();
  const [params, setParams] = useSearchParams();
  const report = Number(params.get('report'));
  if (report) return <CropReport id={report} onBack={() => setParams({})} />;
  if (params.get('compare')) return <CropCompare onBack={() => setParams({})} onOpen={(id) => setParams({ report: String(id) })} />;
  return (
    <RecordPage page="farm.seasons"
      headerExtra={<button className="btn" onClick={() => setParams({ compare: '1' })}><BarChart3 size={16} /> {t('Compare seasons')}</button>}
      rowExtras={(res, row) => res.key === 'farm.seasons' && <button className="btn !px-2.5" onClick={() => setParams({ report: String(row.id) })}>{t('Crop report')}</button>} />
  );
}
