import { createPortal } from 'react-dom';
import { useApp } from '../app';

export default function Toast() {
  const { message } = useApp();
  if (!message) return null;
  return createPortal(
    <div role="status" className={`fixed left-1/2 top-3 z-[60] w-max max-w-[92vw] -translate-x-1/2 motion-drop rounded-xl border bg-raised px-4 py-3 text-sm font-semibold shadow-lg no-print ${message.bad ? 'border-bad text-bad' : 'border-brand text-good'}`}>
      {message.text}
    </div>,
    document.body,
  );
}
