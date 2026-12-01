import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from '@/components/Layout';
import Spinner from '@/components/Spinner';
import SignIn from '@/components/SignIn';
import useCurrentUser from '@/hooks/useCurrentUser';
import Home from '@/pages/Home';
import Project from '@/pages/Project';
import Voices from '@/pages/Voices';
import Admin from '@/pages/Admin';
import Terms from '@/pages/Terms';

export default function App() {
  const { user, status } = useCurrentUser();
  const { pathname } = useLocation();
  if (pathname === '/terms') return <Terms />;
  if (status === 'loading') return <div className="min-h-screen grid place-items-center"><Spinner label="Signing you in…" /></div>;
  if (status !== 'ok') return <SignIn notInvited={status === 'not_registered'} />;
  return (
    <Layout user={user}>
      <Routes>
        <Route path="/" element={<Home user={user} />} />
        <Route path="/webinar/:id" element={<Project user={user} />} />
        <Route path="/voice" element={<Voices user={user} />} />
        <Route path="/admin" element={user?.role === 'admin' ? <Admin /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
