import { useApp } from '../app';
import Modal from './Modal';

export default function ConfirmDialog({ title, text, onConfirm, onClose }: { title: string; text?: string; onConfirm: () => void; onClose: () => void }) {
  const { t } = useApp();
  return (
    <Modal title={title} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>{t('No')}</button><button className="btn-danger" onClick={onConfirm}>{t('Yes')}</button></>}>
      {text && <p className="m-0">{text}</p>}
    </Modal>
  );
}
