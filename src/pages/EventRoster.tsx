import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router';
import {
  IconAlert,
  IconArrowLeft,
  IconCheck,
  IconCheckCircle,
  IconClock,
  IconLocate,
  IconMapPin,
  IconSearch,
  IconUsers,
  IconX,
} from '../components/Icons';
import Sheet from '../components/Sheet';
import { EmptyState, SkeletonList } from '../components/Ui';
import { useStaff } from '../context/auth-context';
import { correctAttendance, getEvent, getRoster, recordAttendance } from '../lib/api';
import { eventState, formatDateTime, formatTime, getInitials, STATE_LABEL } from '../lib/format';
import { getPosition } from '../lib/geo';
import { errorMessage } from '../lib/messages';
import { useSignedUrls } from '../lib/useSignedUrls';
import type { EventDetail, RosterRow } from '../types';

const FILTERS = [
  ['absent', 'Belum hadir'],
  ['present', 'Sudah hadir'],
  ['all', 'Semua'],
] as const;
type Filter = (typeof FILTERS)[number][0];

const MAX_ROWS = 100;

interface NoticeState {
  type: 'ok' | 'error';
  text: string;
}
interface Selection {
  member: RosterRow;
  mode: 'record' | 'correct';
}

function Notice({ notice }: { notice: NoticeState | null }) {
  if (!notice) return null;
  return (
    <div className={`notice ${notice.type}`} role="status">
      {notice.type === 'ok' ? (
        <IconCheckCircle size={18} style={{ flex: 'none', marginTop: 1 }} />
      ) : (
        <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
      )}
      <span>{notice.text}</span>
    </div>
  );
}

export default function EventRoster() {
  const { id = '' } = useParams();
  const { profile } = useStaff();
  const isAdmin = profile.role === 'admin';

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [roster, setRoster] = useState<RosterRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>('absent');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Selection | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getEvent(id), getRoster(id)])
      .then(([ev, rows]) => {
        if (!active) return;
        setEvent(ev);
        setRoster(rows);
      })
      .catch((err: unknown) => {
        if (active) setNotice({ type: 'error', text: errorMessage(err) });
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const urls = useSignedUrls((roster ?? []).map((r) => r.photo_path));

  const counts = useMemo(() => {
    const list = roster ?? [];
    const present = list.filter((r) => r.present).length;
    return {
      all: list.length,
      present,
      absent: list.length - present,
    };
  }, [roster]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (roster ?? []).filter(
      (r) =>
        (filter === 'all' || (filter === 'present') === r.present) &&
        (!q || r.full_name.toLowerCase().includes(q) || (r.member_no ?? '').toLowerCase().includes(q)),
    );
  }, [roster, filter, query]);

  if (!event || !roster) {
    return notice ? <Notice notice={notice} /> : <SkeletonList count={5} />;
  }

  const state = eventState(event);
  const total = roster.filter((r) => r.present || r.member_no).length;
  const presentCount = roster.filter((r) => r.present).length;
  const percent = total ? Math.round((presentCount / total) * 100) : 0;

  const open = (member: RosterRow, mode: Selection['mode']) => {
    setNotice(null);
    setReason('');
    setSelected({ member, mode });
  };

  const confirm = async () => {
    if (!selected) return;
    const { member, mode } = selected;
    setBusy(true);
    setNotice(null);
    try {
      if (mode === 'record') {
        const position = event.geo_required ? await getPosition() : null;
        await recordAttendance(id, member.member_id, position);
        setNotice({ type: 'ok', text: `${member.full_name} tercatat hadir.` });
      } else {
        await correctAttendance(id, member.member_id, !member.present, reason);
        setNotice({ type: 'ok', text: 'Koreksi tersimpan.' });
      }
      setSelected(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const selectedPhoto = selected ? urls[selected.member.photo_path] : undefined;

  return (
    <>
      <Link to="/kegiatan" className="back-pill">
        <IconArrowLeft size={15} />
        <span>Semua kegiatan</span>
      </Link>

      <section className="hero-card anim-card" style={{ '--i': 0 } as CSSProperties}>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1>{event.title}</h1>
            <div className="hero-meta">
              <span className="chip">
                <IconMapPin size={13} />
                <span>{event.location_name}</span>
              </span>
              <span className="chip">
                <IconClock size={13} />
                <span>{formatDateTime(event.starts_at)} – {formatTime(event.ends_at)}</span>
              </span>
              <span className="chip">
                <IconLocate size={13} />
                <span>{event.geo_required ? `Geofence ${event.radius_m} m` : 'Tanpa GPS'}</span>
              </span>
            </div>
          </div>
          <span className={`tag ${state}`}>
            {state === 'open' && <span className="pulse-dot" />}
            <span>{STATE_LABEL[state]}</span>
          </span>
        </div>

        <div className="progress-wrap">
          <div className="progress-head">
            <span className="muted">
              <strong style={{ color: 'var(--ink)' }} className="num">{presentCount}</strong> dari{' '}
              <span className="num">{total}</span> anggota hadir
            </span>
            <span className="progress-pct num">{percent}%</span>
          </div>
          <div className="progress" aria-label={`${presentCount} dari ${total} anggota hadir`}>
            <div className="progress-bar" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </section>

      {!selected && <Notice notice={notice} />}

      <div className="toolbar-card">
        <div className="toolbar">
          <div className="input-wrap has-right">
            <span className="input-icon">
              <IconSearch size={16} />
            </span>
            <input
              type="search"
              placeholder="Cari nama atau nomor anggota…"
              aria-label="Cari anggota"
              value={query}
              onChange={(e) => { setQuery(e.target.value); }}
            />
            {query && (
              <button
                type="button"
                className="input-action"
                onClick={() => { setQuery(''); }}
                aria-label="Hapus pencarian"
              >
                <IconX size={15} />
              </button>
            )}
          </div>

          <div className="seg" role="group" aria-label="Filter kehadiran">
            {FILTERS.map(([value, label]) => (
              <button key={value} aria-pressed={filter === value} onClick={() => { setFilter(value); }}>
                <span>{label}</span>
                <span className="seg-count num">{counts[value]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<IconUsers size={24} />}
          title="Tidak ada anggota pada daftar ini"
          description={query ? 'Coba kata kunci nama atau nomor anggota lain.' : 'Semua anggota pada kategori ini telah selesai diproses.'}
        />
      ) : (
        <ul className="list">
          {rows.slice(0, MAX_ROWS).map((r, idx) => {
            const photo = urls[r.photo_path];
            return (
              <li key={r.member_id} className="row-card anim-card" style={{ '--i': idx } as CSSProperties}>
                {photo ? (
                  <img className="photo" src={photo} alt="" loading="lazy" />
                ) : (
                  <div className="photo photo-placeholder" aria-hidden="true">
                    {getInitials(r.full_name)}
                  </div>
                )}

                <div className="grow">
                  <div className="row-card-title">
                    <strong>{r.full_name}</strong>
                    <span className="chip num">{r.member_no ?? '—'}</span>
                  </div>
                  {r.present && r.recorded_at && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                      <span className="muted" style={{ fontSize: '0.82rem' }}>
                        Hadir {formatTime(r.recorded_at)} · oleh {r.recorded_by_name ?? '—'}
                        {r.distance_m != null && ` · ${Math.round(r.distance_m)} m`}
                      </span>
                      {r.method === 'correction' && <span className="tag upcoming">Koreksi</span>}
                    </div>
                  )}
                </div>

                <div className="actions">
                  {r.present && (
                    <span className="tag open">
                      <IconCheck size={13} />
                      <span>Hadir</span>
                    </span>
                  )}
                  {!r.present && state === 'open' && (
                    <button className="btn small" onClick={() => { open(r, 'record'); }}>
                      <IconCheck size={14} />
                      <span>Catat hadir</span>
                    </button>
                  )}
                  {isAdmin && (
                    <button className="btn ghost small" onClick={() => { open(r, 'correct'); }}>
                      Koreksi
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {rows.length > MAX_ROWS && (
        <p className="muted" style={{ marginTop: 12, textAlign: 'center' }}>
          Menampilkan {MAX_ROWS} teratas. Persempit dengan pencarian.
        </p>
      )}

      {selected && (
        <Sheet
          title={selected.mode === 'record' ? 'Catat kehadiran' : 'Koreksi kehadiran'}
          onClose={() => {
            if (!busy) setSelected(null);
          }}
        >
          {selectedPhoto && (
            <img className="big-photo" src={selectedPhoto} alt={`Foto ${selected.member.full_name}`} />
          )}
          <div style={{ marginBottom: 12 }}>
            <h2>{selected.member.full_name}</h2>
            <span className="chip num" style={{ marginTop: 4 }}>{selected.member.member_no ?? '—'}</span>
          </div>
          {selected.mode === 'record' ? (
            <p className="muted" style={{ fontSize: '0.92rem' }}>
              Cocokkan wajah anggota di depan Anda dengan foto di atas sebelum mencatat kehadiran.
            </p>
          ) : (
            <label className="field">
              Alasan koreksi (wajib, minimal 5 karakter)
              <textarea
                rows={3}
                placeholder="Jelaskan alasan koreksi status kehadiran…"
                value={reason}
                onChange={(e) => { setReason(e.target.value); }}
              />
            </label>
          )}
          <Notice notice={notice} />
          <div className="sheet-actions">
            <button className="btn ghost" disabled={busy} onClick={() => { setSelected(null); }}>
              Batal
            </button>
            <button
              className={`btn ${selected.mode === 'correct' && selected.member.present ? 'danger' : ''}`}
              disabled={busy || (selected.mode === 'correct' && reason.trim().length < 5)}
              onClick={confirm}
            >
              {busy && <span className="spinner" aria-hidden="true" />}
              <span>
                {busy
                  ? 'Memproses…'
                  : selected.mode === 'record'
                    ? 'Cocok, catat hadir'
                    : selected.member.present
                      ? 'Batalkan hadir'
                      : 'Tandai hadir'}
              </span>
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
