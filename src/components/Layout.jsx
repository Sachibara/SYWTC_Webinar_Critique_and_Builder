import { Link, NavLink } from 'react-router-dom';
import { Home, LogOut, Mic, Shield } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import FloatingClock from '@/components/FloatingClock';
import { APP, LOGO_URL } from '@/lib/brand';

const ICONS = { mic: Mic };

/** SYWTC workspace frame (matches the Pitching Agent / CEO Dashboard apps): gold brand rail, white work panel
 *  over the buildings artwork, profile in the rail, and the shared floating clock (local time, pickable timezone). */
export default function Layout({ user, children }) {
  const items = [{ to: '/', label: 'My work', Icon: Home, end: true }, ...(APP.nav ?? []).map((n) => ({ ...n, Icon: ICONS[n.icon] }))];
  if (user?.role === 'admin') items.push({ to: '/admin', label: 'Knowledge library', Icon: Shield });
  return (
    <div className="frame">
      <a href="#main" className="skip-link">Skip to workspace</a>
      <aside className="rail" aria-label={`${APP.name} navigation`}>
        <img src={LOGO_URL} width="621" height="255" alt="Speak Your Way To Cash" className="rail-logo" />
        <nav className="rail-nav" aria-label="Workspace">
          {items.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `rail-link ${isActive ? 'is-active' : ''}`}>
              {Icon && <Icon size={15} aria-hidden="true" />}{label}
            </NavLink>
          ))}
        </nav>
        <div className="rail-profile">
          <strong>{user?.full_name || user?.email}</strong>
          <span>{user?.role === 'admin' ? 'Administrator' : 'Client'}</span>
        </div>
      </aside>
      <main id="main" tabIndex={-1} className="panel">
        <header className="panel-head">
          <strong className="text-ink font-semibold">{APP.name}</strong>
          <span className="ml-auto text-xs hidden sm:inline">{user?.role === 'admin' ? 'Admin workspace' : 'Client workspace'}</span>
          <button onClick={() => base44.auth.logout(window.location.origin)} className="btn-ghost px-3 py-1.5 text-xs"><LogOut size={13} aria-hidden="true" />Sign out</button>
        </header>
        {children}
        <footer className="mt-10 border-t border-ink-100 pt-4 pb-2 text-xs text-ink-500 no-print">
          © {new Date().getFullYear()} Speak Your Way To Cash®. AI coaching for educational purposes — not legal, tax or financial advice. Results are not guaranteed. <Link to="/terms" className="underline">Terms &amp; privacy</Link>
        </footer>
      </main>
      <FloatingClock />
    </div>
  );
}
