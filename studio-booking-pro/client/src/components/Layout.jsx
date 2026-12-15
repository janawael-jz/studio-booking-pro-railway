import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useRealtime } from '../SocketContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const { unread } = useRealtime();
  const nav = useNavigate();
  const staff = user && ['staff', 'admin'].includes(user.role);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="topbar">
        <Link to="/" className="brand">Studio &amp; Court</Link>
        <nav aria-label="Main" className="links">
          <NavLink to="/" end>Book a slot</NavLink>
          {user && <NavLink to="/my-bookings">My bookings</NavLink>}
          {staff && <NavLink to="/dashboard">Dashboard</NavLink>}
          {staff && <NavLink to="/manage/bookings">Bookings</NavLink>}
          {staff && <NavLink to="/manage/studios">Studios</NavLink>}
          {user && user.role === 'admin' && <NavLink to="/manage/users">Users</NavLink>}
        </nav>
        <div className="account">
          {user ? (<>
            <NavLink to="/notifications" className="bell" aria-label={`Notifications, ${unread} unread`}>
              Alerts{unread > 0 && <span className="count">{unread}</span>}
            </NavLink>
            <span className="who">{user.name} <small>({user.role})</small></span>
            <button className="ghost light" onClick={async () => { await logout(); nav('/login'); }}>Log out</button>
          </>) : (<><Link to="/login">Log in</Link><Link to="/register" className="btn small">Sign up</Link></>)}
        </div>
      </header>
      <main id="main"><Outlet /></main>
    </>
  );
}
