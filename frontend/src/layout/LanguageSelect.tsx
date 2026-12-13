import { api } from '../shared/api';
import { useApp } from '../shared/app';

export default function LanguageSelect() {
  const { lang, setLang, me, reload } = useApp();
  const change = async (l: 'en' | 'te') => {
    setLang(l);
    if (!me) return;
    await api('/me', { method: 'PUT', body: { full_name: me.full_name, upi_id: me.upi_id ?? '', language: l } }).catch(() => {});
    reload();
  };
  return (
    <select className="input !w-auto" value={lang} onChange={(e) => change(e.target.value as 'en' | 'te')} aria-label="Language">
      <option value="en">English</option>
      <option value="te">తెలుగు</option>
    </select>
  );
}
