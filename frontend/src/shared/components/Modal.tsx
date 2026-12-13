import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// ---- The phone Back button closes the open popup ----
const stack: { close: () => void }[] = [];
let ignore = 0;
window.addEventListener('popstate', () => {
  if (ignore > 0) { ignore--; return; }
  stack.pop()?.close();
});
/** Call before navigating away from inside a popup, so closing it does not undo the navigation. */
export const forgetPopups = () => { stack.length = 0; };

function useBackClose(onClose: () => void) {
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => {
    const entry = { close: () => latest.current() };
    stack.push(entry);
    window.history.pushState({ ...window.history.state, popup: stack.length }, '');
    return () => {
      const at = stack.indexOf(entry);
      if (at >= 0) { stack.splice(at, 1); ignore++; window.history.back(); }
    };
  }, []);
}

/** Popup: a full-height sheet on phones, a centred card on larger screens. Buttons stay at the bottom. */
export default function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useBackClose(onClose);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 no-print motion-fade">
      <div role="dialog" aria-modal="true" aria-label={title}
        className="motion-sheet flex w-full max-h-[94dvh] sm:max-h-[90vh] sm:max-w-lg flex-col rounded-t-2xl sm:rounded-2xl border border-line bg-card text-text shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="m-0 text-lg font-bold">{title}</h2>
          <button className="btn !min-h-9 !px-2" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-4 py-3">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
