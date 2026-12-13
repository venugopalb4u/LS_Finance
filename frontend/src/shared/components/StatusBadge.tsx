import { AlertTriangle, Ban, CheckCircle2, Circle, Clock } from 'lucide-react';
import { useApp } from '../app';

const STATUS: Record<string, [string, string, typeof Circle]> = {
  paid: ['Paid', 'text-good', CheckCircle2], part_paid: ['Part paid', 'text-warn', Clock], issued: ['Issued', 'text-muted', Circle],
  overdue: ['Overdue', 'text-bad', AlertTriangle], cancelled: ['Cancelled', 'text-muted', Ban], draft: ['Draft', 'text-muted', Circle],
  vacant: ['Vacant', 'text-warn', Circle], occupied: ['Occupied', 'text-good', CheckCircle2], active: ['Active', 'text-good', CheckCircle2],
  closed: ['Closed', 'text-muted', Ban], ended: ['Ended', 'text-muted', Ban],
};

/** Status is shown with an icon and a word, never by colour alone. */
export default function StatusBadge({ value }: { value: string }) {
  const { t } = useApp();
  const [label, colour, Icon] = STATUS[value] ?? [value, 'text-muted', Circle];
  return <span className={`inline-flex items-center gap-1 font-semibold ${colour}`}><Icon size={14} />{t(label)}</span>;
}
