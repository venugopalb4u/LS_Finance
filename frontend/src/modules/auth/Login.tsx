import { useState, type FormEvent } from 'react';
import { api, isApp, serverAddress } from '../../shared/api';
import { useApp } from '../../shared/app';
import Alert from '../../shared/components/Alert';
import { TextField } from '../../shared/components/Fields';
import AuthLayout from './AuthLayout';

export default function Login() {
  const { t, signIn } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [server, setServer] = useState(serverAddress.get());
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username || !password) return setError(t('Enter your user name and password'));
    if (isApp) {
      if (!/^https?:\/\/.+/i.test(server.trim())) return setError(t('Enter the server address, for example http://192.168.0.105:8100'));
      serverAddress.set(server);
    }
    setBusy(true);
    setError('');
    try {
      const { token } = await api<{ token: string }>('/auth/login', { body: { username, password } });
      await signIn(token);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate>
        {error && <Alert>{error}</Alert>}
        {isApp && <TextField label={t('Server address')} value={server} onChange={(e) => setServer(e.target.value)} autoCapitalize="none" inputMode="url" placeholder="http://192.168.0.105:8100" />}
        <TextField label={t('User name or mobile')} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus={!isApp} />
        <TextField label={t('Password')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <button className="btn-primary w-full" disabled={busy}>{t('Sign in')}</button>
        <p className="mb-0 text-xs text-muted">{t('Forgot your password? Ask the Admin to reset it.')}</p>
      </form>
    </AuthLayout>
  );
}
