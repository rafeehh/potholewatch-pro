import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { APP_NAME } from '../config';
import { useSession } from '../lib/session';

export default function Layout() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();

  return (
    <>
      <header className="topbar">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            PW
          </span>
          <span>
            {APP_NAME}
            <small>Road hazard register</small>
          </span>
        </Link>
        <nav className="nav" aria-label="Main">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Feed
          </NavLink>
          <NavLink to="/report" className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Report a pothole
          </NavLink>
          {user?.isAdmin && (
            <NavLink to="/admin" className={({ isActive }) => (isActive ? 'active' : undefined)}>
              Authenticator
            </NavLink>
          )}
        </nav>
        {user ? (
          <div className="user-chip">
            <span className="user-dot" aria-hidden="true" />
            <span className="user-name" title={user.email}>
              {user.name}
              {user.isAdmin ? ' · admin' : ''}
            </span>
            <button className="btn small ghost" type="button" onClick={signOut}>
              Sign out
            </button>
          </div>
        ) : (
          <button className="btn small" type="button" onClick={() => navigate('/login')}>
            Sign in
          </button>
        )}
      </header>
      <main className="page">
        <Outlet />
        <footer className="foot">
          <span>Kerala only · {new Date().getFullYear()} · free and open source</span>
          <Link to="/report">Report a pothole</Link>
          <span>Photos and reports are checked by AI and by moderators</span>
        </footer>
      </main>
    </>
  );
}
