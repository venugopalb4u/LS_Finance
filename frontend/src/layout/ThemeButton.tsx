import { Moon, Sun } from 'lucide-react';
import { useApp } from '../shared/app';

export default function ThemeButton() {
  const { theme, toggleTheme } = useApp();
  const label = theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode';
  return <button className="btn !px-3" onClick={toggleTheme} aria-label={label} title={label}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>;
}
