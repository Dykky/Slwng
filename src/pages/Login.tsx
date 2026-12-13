import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { IconAlert, IconBrand, IconEye, IconEyeOff, IconLock, IconMail } from '../components/Icons';
import { useAuth } from '../context/auth-context';

export default function Login() {
  const { session, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (session) return <Navigate to="/kegiatan" replace />;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: failure } = await signIn(email.trim(), password);
    if (failure) setError('Email atau kata sandi salah.');
    setBusy(false);
  };

  return (
    <main className="page narrow anim-page">
      <div className="card-auth">
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <IconBrand size={24} />
          </div>
          <span className="brand-badge">TKG-SILIWANGI</span>
          <h1>Masuk petugas</h1>
          <p className="muted">Khusus admin dan petugas absensi.</p>
        </div>

        <form onSubmit={submit} className="stack">
          <label className="field">
            Email
            <div className="input-wrap">
              <span className="input-icon">
                <IconMail size={17} />
              </span>
              <input
                type="email"
                autoComplete="username"
                placeholder="nama@organisasi.id"
                required
                value={email}
                onChange={(e) => { setEmail(e.target.value); }}
              />
            </div>
          </label>

          <label className="field">
            Kata sandi
            <div className="input-wrap has-right">
              <span className="input-icon">
                <IconLock size={17} />
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                required
                value={password}
                onChange={(e) => { setPassword(e.target.value); }}
              />
              <button
                type="button"
                className="input-action"
                onClick={() => { setShowPassword((v) => !v); }}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              >
                {showPassword ? <IconEyeOff size={17} /> : <IconEye size={17} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="notice error" role="alert">
              <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <button className="btn" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            <span>{busy ? 'Memverifikasi…' : 'Masuk ke dasbor'}</span>
          </button>
        </form>

        <div className="auth-footer">
          Ingin mendaftar sebagai anggota baru? <Link to="/daftar">Daftar di sini</Link>
        </div>
      </div>
    </main>
  );
}
