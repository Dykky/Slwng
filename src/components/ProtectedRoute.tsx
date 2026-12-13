import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from '../context/auth-context';
import { isOwnerEmail } from '../lib/format';
import type { StaffRole } from '../types';
import { IconLogOut, IconShield } from './Icons';

export default function ProtectedRoute({
  role,
  ownerOnly = false,
  children,
}: {
  role?: StaffRole;
  ownerOnly?: boolean;
  children: ReactNode;
}) {
  const { loading, session, profile, signOut } = useAuth();

  if (loading) {
    return (
      <div className="state-card anim-page">
        <span className="spinner lg" aria-hidden="true" />
        <p className="muted">Memuat sesi petugas…</p>
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  if (!profile) {
    return (
      <div className="state-card anim-page">
        <div className="empty-icon">
          <IconShield size={24} />
        </div>
        <div>
          <h2>Akses belum aktif</h2>
          <p className="muted" style={{ marginTop: 4 }}>Akun ini belum terdaftar sebagai admin atau petugas.</p>
        </div>
        <button className="btn" onClick={() => void signOut()}>
          <IconLogOut size={16} />
          <span>Keluar</span>
        </button>
      </div>
    );
  }
  if (role && profile.role !== role) return <Navigate to="/kegiatan" replace />;
  if (ownerOnly && !isOwnerEmail(session.user.email)) return <Navigate to="/kegiatan" replace />;
  return children;
}
