import { NavLink, Outlet } from 'react-router';
import { useAuth, useStaff } from '../context/auth-context';
import { getInitials, isOwnerEmail } from '../lib/format';
import { IconBrand, IconCalendar, IconLogOut, IconShield, IconUsers } from './Icons';

export default function Layout() {
  const { session } = useAuth();
  const { profile, signOut } = useStaff();
  const isAdmin = profile.role === 'admin';
  const isOwner = isOwnerEmail(session?.user.email);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/kegiatan" className="brand-link">
            <span className="brand-mark">
              <IconBrand size={18} />
            </span>
            <span>TKG-SILIWANGI</span>
          </NavLink>

          <nav className="topbar-nav" aria-label="Navigasi utama">
            <NavLink to="/kegiatan">
              <IconCalendar size={15} />
              <span>Kegiatan</span>
            </NavLink>
            {isAdmin && (
              <NavLink to="/anggota">
                <IconUsers size={15} />
                <span>Anggota</span>
              </NavLink>
            )}
            {isAdmin && isOwner && (
              <NavLink to="/audit">
                <IconShield size={15} />
                <span>Audit</span>
              </NavLink>
            )}
          </nav>

          <div className="user-pill" title={profile.full_name}>
            <span className="user-avatar" aria-hidden="true">{getInitials(profile.full_name)}</span>
            <span className="who">{profile.full_name}</span>
            <span className={`role-chip ${isAdmin ? 'admin' : ''}`}>
              {isOwner ? 'Owner' : isAdmin ? 'Admin' : 'Petugas'}
            </span>
          </div>

          <button className="btn ghost small" onClick={() => void signOut()} aria-label="Keluar dari akun">
            <IconLogOut size={15} />
            <span className="logout-label">Keluar</span>
          </button>
        </div>
      </header>

      <main className="page anim-page">
        <Outlet />
      </main>

      <nav className="mobile-nav" aria-label="Navigasi seluler">
        <NavLink to="/kegiatan">
          <IconCalendar size={19} />
          <span>Kegiatan</span>
        </NavLink>
        {isAdmin && (
          <NavLink to="/anggota">
            <IconUsers size={19} />
            <span>Anggota</span>
          </NavLink>
        )}
        {isAdmin && isOwner && (
          <NavLink to="/audit">
            <IconShield size={19} />
            <span>Audit</span>
          </NavLink>
        )}
      </nav>
    </>
  );
}
