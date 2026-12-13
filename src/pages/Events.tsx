import { useEffect, useMemo, useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  IconAlert,
  IconArrowRight,
  IconCalendar,
  IconClock,
  IconLocate,
  IconMapPin,
  IconPlus,
  IconX,
} from '../components/Icons';
import { EmptyState, SkeletonList } from '../components/Ui';
import { useStaff } from '../context/auth-context';
import { createEvent, listEvents } from '../lib/api';
import { eventState, formatDateTime, STATE_LABEL } from '../lib/format';
import { getPosition } from '../lib/geo';
import { errorMessage } from '../lib/messages';
import type { EventSummary } from '../types';

interface EventFormState {
  title: string;
  location_name: string;
  latitude: string;
  longitude: string;
  radius_m: string;
  geo_required: boolean;
  starts_at: string;
  ends_at: string;
}
type TextField = Exclude<keyof EventFormState, 'geo_required'>;

const EMPTY_FORM: EventFormState = {
  title: '',
  location_name: '',
  latitude: '',
  longitude: '',
  radius_m: '100',
  geo_required: true,
  starts_at: '',
  ends_at: '',
};

export default function Events() {
  const { profile } = useStaff();
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locAccuracy, setLocAccuracy] = useState<number | null>(null);
  const [error, setError] = useState('');

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    listEvents()
      .then((rows) => {
        if (active) setEvents(rows);
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const stats = useMemo(() => {
    if (!events) return null;
    let open = 0;
    let upcoming = 0;
    for (const ev of events) {
      const s = eventState(ev);
      if (s === 'open') open += 1;
      else if (s === 'upcoming') upcoming += 1;
    }
    return { total: events.length, open, upcoming };
  }, [events]);

  const setText = (key: TextField) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const fillMyLocation = async () => {
    setLocating(true);
    setError('');
    try {
      const { lat, lng, accuracy } = await getPosition({ targetAccuracyM: 80, timeoutMs: 10000 });
      setForm((f) => ({ ...f, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }));
      setLocAccuracy(Math.round(accuracy));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLocating(false);
    }
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await createEvent({
        title: form.title.trim(),
        location_name: form.location_name.trim(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        radius_m: Number(form.radius_m),
        geo_required: form.geo_required,
        starts_at: new Date(form.starts_at).toISOString(),
        ends_at: new Date(form.ends_at).toISOString(),
      });
      setForm(EMPTY_FORM);
      setLocAccuracy(null);
      setShowForm(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Kegiatan</h1>
          <p className="page-subtitle">Pantau jadwal aktif dan kelola absensi kehadiran anggota.</p>
        </div>
        {profile.role === 'admin' && (
          <button
            className={`btn ${showForm ? 'ghost' : ''}`}
            onClick={() => { setShowForm((v) => !v); }}
          >
            {showForm ? <IconX size={16} /> : <IconPlus size={16} />}
            <span>{showForm ? 'Tutup form' : 'Kegiatan baru'}</span>
          </button>
        )}
      </div>

      {stats && (
        <div className="stats-grid">
          <div className="stat-card anim-card" style={{ '--i': 0 } as CSSProperties}>
            <div className="stat-icon">
              <IconCalendar size={18} />
            </div>
            <div>
              <span className="stat-label">Total kegiatan</span>
              <span className="stat-value num">{stats.total}</span>
            </div>
          </div>

          <div className="stat-card anim-card" style={{ '--i': 1 } as CSSProperties}>
            <div className="stat-icon brand">
              {stats.open > 0 ? <span className="pulse-dot" /> : <IconClock size={18} />}
            </div>
            <div>
              <span className="stat-label">Sedang berlangsung</span>
              <span className="stat-value num">{stats.open}</span>
            </div>
          </div>

          <div className="stat-card anim-card" style={{ '--i': 2 } as CSSProperties}>
            <div className="stat-icon warn">
              <IconClock size={18} />
            </div>
            <div>
              <span className="stat-label">Akan datang</span>
              <span className="stat-value num">{stats.upcoming}</span>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={submit} className="card stack anim-page">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2>Buat kegiatan baru</h2>
            <span className="tag">Admin</span>
          </div>

          <div className="form-section">
            <span className="form-section-title">Informasi dasar</span>
            <label className="field">
              Nama kegiatan
              <input
                required
                minLength={3}
                maxLength={150}
                placeholder="Mis. Rapat Koordinasi Bulanan"
                value={form.title}
                onChange={setText('title')}
              />
            </label>
            <label className="field">
              Nama lokasi
              <input
                required
                maxLength={150}
                placeholder="Mis. Aula Utama Gedung A"
                value={form.location_name}
                onChange={setText('location_name')}
              />
            </label>
          </div>

          <div className="form-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="form-section-title">Lokasi &amp; geofencing</span>
                {locAccuracy !== null && (
                  <span className={`tag ${locAccuracy <= 100 ? 'open' : 'upcoming'}`}>
                    Akurasi ±{locAccuracy} m
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn ghost small"
                disabled={locating}
                onClick={fillMyLocation}
              >
                {locating ? <span className="spinner" aria-hidden="true" /> : <IconLocate size={15} />}
                <span>{locating ? 'Mengunci GPS…' : 'Pakai lokasi saya sekarang'}</span>
              </button>
            </div>
            <div className="grid2">
              <label className="field">
                Latitude
                <input required type="number" step="any" min="-90" max="90" value={form.latitude} onChange={setText('latitude')} />
              </label>
              <label className="field">
                Longitude
                <input required type="number" step="any" min="-180" max="180" value={form.longitude} onChange={setText('longitude')} />
              </label>
            </div>
            <label className="field">
              Radius maksimum (meter)
              <input required type="number" min="20" max="5000" value={form.radius_m} onChange={setText('radius_m')} />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={form.geo_required}
                onChange={(e) => { setForm((f) => ({ ...f, geo_required: e.target.checked })); }}
              />
              Wajib cek lokasi perangkat petugas saat mencatat absensi
            </label>
          </div>

          <div className="form-section">
            <span className="form-section-title">Jadwal pelaksanaan</span>
            <div className="grid2">
              <label className="field">
                Mulai
                <input required type="datetime-local" value={form.starts_at} onChange={setText('starts_at')} />
              </label>
              <label className="field">
                Selesai
                <input required type="datetime-local" value={form.ends_at} onChange={setText('ends_at')} />
              </label>
            </div>
          </div>

          {error && (
            <div className="notice error" role="alert">
              <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <button className="btn" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            <span>{busy ? 'Menyimpan kegiatan…' : 'Simpan kegiatan'}</span>
          </button>
        </form>
      )}

      {!showForm && error && (
        <div className="notice error" role="alert">
          <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {events === null && !error && <SkeletonList count={4} twoCol />}

      {events?.length === 0 && (
        <EmptyState
          icon={<IconCalendar size={24} />}
          title="Belum ada kegiatan"
          description={
            profile.role === 'admin'
              ? 'Mulai dengan membuat kegiatan pertama untuk membuka pencatatan absensi.'
              : 'Belum ada jadwal kegiatan yang tersedia saat ini.'
          }
          action={
            profile.role === 'admin' && !showForm ? (
              <button className="btn small" onClick={() => { setShowForm(true); }}>
                <IconPlus size={15} />
                <span>Buat kegiatan baru</span>
              </button>
            ) : undefined
          }
        />
      )}

      {events && events.length > 0 && (
        <ul className="cards-grid two-col">
          {events.map((ev, idx) => {
            const state = eventState(ev);
            return (
              <li key={ev.id} className="anim-card" style={{ '--i': idx } as CSSProperties}>
                <Link to={`/kegiatan/${ev.id}`} className="event-card">
                  <div>
                    <div className="event-card-top">
                      <span className={`tag ${state}`}>
                        {state === 'open' && <span className="pulse-dot" />}
                        <span>{STATE_LABEL[state]}</span>
                      </span>
                      <span className="event-card-arrow" aria-hidden="true">
                        <IconArrowRight size={15} />
                      </span>
                    </div>

                    <h2 className="event-card-title" style={{ marginTop: 12 }}>{ev.title}</h2>
                    <div className="meta-row">
                      <IconMapPin size={14} style={{ flex: 'none' }} />
                      <span>{ev.location_name}</span>
                    </div>
                  </div>

                  <div className="event-card-foot">
                    <div className="meta-row" style={{ fontSize: '0.8rem' }}>
                      <IconClock size={14} style={{ flex: 'none' }} />
                      <span>{formatDateTime(ev.starts_at)} – {formatDateTime(ev.ends_at)}</span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
