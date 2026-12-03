import { Link, NavLink, Outlet } from 'react-router-dom';

export default function Layout() {
  return (
    <>
      <header className="topbar">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            PW
          </span>
          <span>
            PotholeWatch
            <small>Complaint register</small>
          </span>
        </Link>
        <nav className="nav" aria-label="Main">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Register
          </NavLink>
          <NavLink to="/report" className={({ isActive }) => (isActive ? 'active' : undefined)}>
            File a complaint
          </NavLink>
        </nav>
        <span className="local-pill" title="No server: every complaint is stored in this browser">
          <span className="dot" aria-hidden="true" />
          Saved in this browser
        </span>
      </header>
      <main className="page">
        <Outlet />
        <footer className="foot">
          <span>PotholeWatch · static site, no server, no database bill</span>
          <Link to="/report">File a complaint</Link>
          <span>Export CSV → open in Excel or Google Sheets</span>
        </footer>
      </main>
    </>
  );
}
