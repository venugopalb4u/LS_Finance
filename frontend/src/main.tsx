import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import Shell from './layout/Shell';
import Login from './modules/auth/Login';
import MustChangePassword from './modules/auth/MustChangePassword';
import Profile from './modules/auth/Profile';
import Home from './modules/home/Home';
import PAGES from './modules/pages';
import Search from './modules/search/Search';
import { AppProvider, levelOf, useApp } from './shared/app';
import EmptyState from './shared/components/EmptyState';
import Toast from './shared/components/Toast';
// fonts of the three themes, served by this application
import '@fontsource-variable/inter';
import '@fontsource-variable/nunito';
import '@fontsource-variable/source-sans-3';
import '@fontsource-variable/source-serif-4';
import './theme.css';

/** The one place that opens a module page: no permission, no page. The API checks again on every request. */
function PageRoute() {
  const { page = '' } = useParams();
  const { me, t } = useApp();
  if (levelOf(me, page) < 1) return <EmptyState title={t('You do not have access')} />;
  const Page = PAGES[page];
  return Page ? <Page /> : <EmptyState title={t('Page not found')} />;
}

function App() {
  const { me, loading, offline, reload, t } = useApp();
  if (loading) return <p className="p-6">{t('Loading')}...</p>;
  if (offline && !me) {
    return (
      <div className="mx-auto max-w-md p-6 text-center">
        <h1 className="text-xl font-bold">{t('Cannot reach the server')}</h1>
        <p className="text-muted">{t('The application server is not responding. Check that the API window is open, then try again.')}</p>
        <button className="btn-primary" onClick={() => reload()}>{t('Retry')}</button>
      </div>
    );
  }
  if (!me) return <Login />;
  if (me.must_change_password) return <MustChangePassword />;
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/search" element={<Search />} />
        <Route path="/p/:page" element={<PageRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <AppProvider>
      <App />
      <Toast />
    </AppProvider>
  </BrowserRouter>,
);
