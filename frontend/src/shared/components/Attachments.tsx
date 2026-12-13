import { useEffect, useState } from 'react';
import { api } from '../api';
import { useApp } from '../app';
import Alert from './Alert';
import Modal from './Modal';

interface BillFile { id: number; file_name: string }

export default function Attachments({ resource, rowId, canEdit, onClose }: { resource: string; rowId: number; canEdit: boolean; onClose: () => void }) {
  const { t } = useApp();
  const [files, setFiles] = useState<BillFile[]>([]);
  const [error, setError] = useState('');
  const base = `/attachments/${resource}/${rowId}`;
  const load = () => api<BillFile[]>(base).then(setFiles).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const upload = async (file?: File) => {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    setError('');
    try { await api(base, { form }); load(); } catch (e) { setError((e as Error).message); }
  };
  const open = async (id: number) => {
    const url = URL.createObjectURL(await api<Blob>(`${base}/${id}`, { blob: true }));
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  return (
    <Modal title={t('Bill photos')} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      {files.length === 0 && <p className="mt-0 text-muted">{t('No bills attached')}</p>}
      {files.map((f) => <button key={f.id} className="btn mb-2 w-full" onClick={() => open(f.id)}>{f.file_name}</button>)}
      {canEdit && (
        <label className="mt-2 block text-sm font-semibold">{t('Add a photo or PDF (up to 5 MB)')}
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="mt-1 block w-full" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
      )}
    </Modal>
  );
}
