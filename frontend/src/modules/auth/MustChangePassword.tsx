import { useApp } from '../../shared/app';
import AuthLayout from './AuthLayout';
import PasswordForm from './PasswordForm';

export default function MustChangePassword() {
  const { t, signOut } = useApp();
  return (
    <AuthLayout>
      <p className="mt-0 font-semibold">{t('Step 1: choose your own password to continue.')}</p>
      <PasswordForm />
      <button className="btn mt-2" onClick={signOut}>{t('Sign out')}</button>
    </AuthLayout>
  );
}
