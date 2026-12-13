import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  IconAlert,
  IconCalendar,
  IconCamera,
  IconCheckCircle,
  IconMapPin,
  IconPhone,
  IconUser,
  IconUsers,
} from '../components/Icons';
import Turnstile from '../components/Turnstile';
import { registerMember } from '../lib/api';
import { compressPhoto } from '../lib/image';
import { errorMessage } from '../lib/messages';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export default function Register() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (!file?.type.startsWith('image/')) throw new Error('invalid_photo');
      const photo = await compressPhoto(file);
      await registerMember({ fullName, phone, birthPlace, birthDate, photo, turnstileToken: token });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <main className="page narrow anim-page">
        <div className="card-auth" style={{ textAlign: 'center' }}>
          <div
            className="auth-brand-icon"
            style={{
              margin: '0 auto 16px',
              background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
              boxShadow: '0 10px 24px -6px rgba(5, 150, 105, 0.45)',
            }}
          >
            <IconCheckCircle size={26} />
          </div>
          <h1>Pendaftaran terkirim</h1>
          <p className="muted" style={{ marginTop: 8 }}>
            Data dan foto wajah Anda telah masuk ke antrean verifikasi. Admin akan menghubungi Anda setelah akun disetujui.
          </p>
          <div className="auth-footer">
            Petugas absensi? <Link to="/login">Masuk ke dasbor</Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page narrow anim-page">
      <div className="card-auth">
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <IconUsers size={24} />
          </div>
          <span className="brand-badge">TKG-SILIWANGI</span>
          <h1>Daftar anggota</h1>
          <p className="muted">Foto wajah dipakai petugas untuk mencocokkan identitas saat absen.</p>
        </div>

        <form onSubmit={submit} className="stack">
          <label className="field">
            Nama lengkap
            <div className="input-wrap">
              <span className="input-icon">
                <IconUser size={17} />
              </span>
              <input
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                placeholder="Sesuai kartu identitas"
                value={fullName}
                onChange={(e) => { setFullName(e.target.value); }}
              />
            </div>
          </label>

          <label className="field">
            Nomor HP
            <div className="input-wrap">
              <span className="input-icon">
                <IconPhone size={17} />
              </span>
              <input
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="08123456789"
                value={phone}
                onChange={(e) => { setPhone(e.target.value); }}
              />
            </div>
          </label>

          <div className="grid2">
            <label className="field">
              Tempat lahir
              <div className="input-wrap">
                <span className="input-icon">
                  <IconMapPin size={17} />
                </span>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Mis. Bandung"
                  value={birthPlace}
                  onChange={(e) => { setBirthPlace(e.target.value); }}
                />
              </div>
            </label>

            <label className="field">
              Tanggal lahir
              <div className="input-wrap">
                <span className="input-icon">
                  <IconCalendar size={17} />
                </span>
                <input
                  required
                  type="date"
                  min="1920-01-01"
                  max={TODAY_ISO}
                  value={birthDate}
                  onChange={(e) => { setBirthDate(e.target.value); }}
                />
              </div>
            </label>
          </div>

          <label className="field">
            Foto wajah (jelas, menghadap kamera)
            <div className={`dropzone ${file ? 'has-file' : ''}`}>
              <input
                required
                type="file"
                accept="image/*"
                capture="user"
                onChange={(e) => { setFile(e.target.files?.[0] ?? null); }}
              />
              {previewUrl ? (
                <img className="dropzone-preview" src={previewUrl} alt="Pratinjau foto wajah" />
              ) : (
                <span className="dropzone-icon">
                  <IconCamera size={22} />
                </span>
              )}
              <div className="grow">
                <strong style={{ display: 'block', fontSize: '0.9rem', color: 'var(--ink)' }}>
                  {file ? file.name : 'Ambil atau pilih foto wajah'}
                </strong>
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  {file
                    ? `${Math.max(1, Math.round(file.size / 1024))} KB · Ketuk untuk mengganti`
                    : 'Format JPG/PNG · Pastikan pencahayaan cukup'}
                </span>
              </div>
            </div>
          </label>

          <div className="turnstile-wrap">
            <Turnstile onToken={setToken} />
          </div>

          {error && (
            <div className="notice error" role="alert">
              <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <button className="btn" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            <span>{busy ? 'Mengirim pendaftaran…' : 'Kirim pendaftaran'}</span>
          </button>
        </form>

        <div className="auth-footer">
          Sudah menjadi petugas? <Link to="/login">Masuk petugas</Link>
        </div>
      </div>
    </main>
  );
}
