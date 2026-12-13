import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import {
  IconAlert,
  IconCalendar,
  IconCheckCircle,
  IconClock,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMail,
  IconPhone,
  IconShield,
  IconUsers,
} from '../components/Icons';
import Sheet from '../components/Sheet';
import { EmptyState, SkeletonList } from '../components/Ui';
import { useAuth } from '../context/auth-context';
import {
  demoteMemberAdmin,
  listMemberAdminMap,
  listMembers,
  promoteMemberToAdmin,
  setMemberStatus,
} from '../lib/api';
import { formatDateTime, formatTTL, getInitials, isOwnerEmail } from '../lib/format';
import { errorMessage } from '../lib/messages';
import { useSignedUrls } from '../lib/useSignedUrls';
import type { Member, MemberAdminInfo, MemberStatus, ReviewStatus } from '../types';

const TABS: readonly (readonly [MemberStatus, string])[] = [
  ['pending', 'Menunggu'],
  ['active', 'Aktif'],
  ['suspended', 'Ditangguhkan'],
  ['rejected', 'Ditolak'],
];

const TAB_TAG_CLASS: Record<MemberStatus, string> = {
  pending: 'upcoming',
  active: 'open',
  suspended: 'danger',
  rejected: 'danger',
};

const TAB_LABEL: Record<MemberStatus, string> = {
  pending: 'Menunggu verifikasi',
  active: 'Aktif',
  suspended: 'Ditangguhkan',
  rejected: 'Ditolak',
};

const ACTIONS: Record<MemberStatus, readonly (readonly [ReviewStatus, string])[]> = {
  pending: [['active', 'Setujui'], ['rejected', 'Tolak']],
  active: [['suspended', 'Tangguhkan']],
  suspended: [['active', 'Aktifkan']],
  rejected: [['active', 'Aktifkan']],
};

const NEEDS_REASON: ReadonlySet<ReviewStatus> = new Set(['rejected', 'suspended']);

interface Target {
  member: Member;
  status: ReviewStatus;
}

interface AdminTarget {
  member: Member;
  mode: 'promote' | 'demote';
  existing?: MemberAdminInfo;
}

export default function Members() {
  const { session } = useAuth();
  const isOwner = isOwnerEmail(session?.user.email);

  const [tab, setTab] = useState<MemberStatus>('pending');
  const [reloadKey, setReloadKey] = useState(0);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [adminMap, setAdminMap] = useState<Record<string, MemberAdminInfo>>({});
  const [target, setTarget] = useState<Target | null>(null);
  const [adminTarget, setAdminTarget] = useState<AdminTarget | null>(null);
  const [reason, setReason] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const loadMembers = listMembers(tab);
    const loadAdmins = isOwner && tab === 'active' ? listMemberAdminMap().catch(() => ({})) : Promise.resolve({});

    Promise.all([loadMembers, loadAdmins])
      .then(([rows, map]) => {
        if (!active) return;
        setMembers(rows);
        setAdminMap(map);
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [tab, reloadKey, isOwner]);

  const urls = useSignedUrls((members ?? []).map((m) => m.photo_path));

  const selectTab = (value: MemberStatus) => {
    setMembers(null);
    setError('');
    setNotice('');
    setTab(value);
  };

  const change = async (member: Member, status: ReviewStatus, why?: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await setMemberStatus(member.id, status, why);
      setTarget(null);
      setReason('');
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const choose = (member: Member, status: ReviewStatus) => {
    if (NEEDS_REASON.has(status)) {
      setReason('');
      setError('');
      setTarget({ member, status });
    } else {
      void change(member, status);
    }
  };

  const openAdminModal = (member: Member, mode: 'promote' | 'demote') => {
    const existing = adminMap[member.id];
    setError('');
    setNotice('');
    setAdminEmail(existing?.email ?? '');
    setAdminPassword('');
    setShowPassword(false);
    setAdminTarget({ member, mode, existing });
  };

  const submitAdminAction = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!adminTarget) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (adminTarget.mode === 'promote') {
        const updated = await promoteMemberToAdmin({
          memberId: adminTarget.member.id,
          email: adminEmail.trim(),
          password: adminPassword,
        });
        setAdminMap((prev) => ({ ...prev, [adminTarget.member.id]: updated }));
        setNotice(`${adminTarget.member.full_name} sekarang memiliki akses Administrator (${updated.email}).`);
      } else {
        const updated = await demoteMemberAdmin(adminTarget.member.id);
        setAdminMap((prev) => ({ ...prev, [adminTarget.member.id]: updated }));
        setNotice(`Akses Administrator untuk ${adminTarget.member.full_name} telah dicabut dan dikembalikan ke anggota biasa.`);
      }
      setAdminTarget(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const hasExistingAdminAccount = Boolean(adminTarget?.existing?.email);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Anggota</h1>
          <p className="page-subtitle">Verifikasi pendaftar baru dan kelola status keanggotaan.</p>
        </div>
        {members !== null && (
          <span className={`tag ${TAB_TAG_CLASS[tab]}`}>
            {tab === 'pending' && members.length > 0 && <span className="pulse-dot" />}
            <span className="num">{members.length}</span>
            <span>{TAB_LABEL[tab]}</span>
          </span>
        )}
      </div>

      <div className="toolbar-card">
        <div className="seg seg-wrap" role="group" aria-label="Status anggota">
          {TABS.map(([value, label]) => (
            <button key={value} aria-pressed={tab === value} onClick={() => { selectTab(value); }}>
              <span>{label}</span>
              {tab === value && members !== null && (
                <span className="seg-count num">{members.length}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="notice ok" role="status">
          <IconCheckCircle size={18} style={{ flex: 'none', marginTop: 1 }} />
          <span>{notice}</span>
        </div>
      )}

      {error && !target && !adminTarget && (
        <div className="notice error" role="alert">
          <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {members === null && !error && <SkeletonList count={4} />}

      {members?.length === 0 && (
        <EmptyState
          icon={<IconUsers size={24} />}
          title="Tidak ada anggota dengan status ini"
          description="Pendaftar atau anggota yang sesuai filter akan tampil di sini."
        />
      )}

      {members && members.length > 0 && (
        <ul className="list">
          {members.map((m, idx) => {
            const photo = urls[m.photo_path];
            const adminInfo = adminMap[m.id];
            const isPromotedAdmin = Boolean(adminInfo?.isAdmin);
            const ttl = formatTTL(m.birth_place, m.birth_date);

            return (
              <li key={m.id} className="row-card anim-card" style={{ '--i': idx } as CSSProperties}>
                {photo ? (
                  <img className="photo large" src={photo} alt={`Foto ${m.full_name}`} loading="lazy" />
                ) : (
                  <div className="photo large photo-placeholder" aria-hidden="true">
                    {getInitials(m.full_name)}
                  </div>
                )}

                <div className="grow">
                  <div className="row-card-title">
                    <strong style={{ fontSize: '1rem' }}>{m.full_name}</strong>
                    <span className={`tag ${TAB_TAG_CLASS[tab]}`}>{TAB_LABEL[tab]}</span>
                    {isOwner && tab === 'active' && isPromotedAdmin && (
                      <span className="tag open">
                        <IconShield size={12} />
                        <span>Administrator</span>
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    <span className="chip num">{m.member_no ?? 'Belum bernomor'}</span>
                    <span className="chip num">
                      <IconPhone size={12} />
                      <span>{m.phone}</span>
                    </span>
                    {ttl && (
                      <span className="chip">
                        <IconCalendar size={12} />
                        <span>{ttl}</span>
                      </span>
                    )}
                    <span className="chip">
                      <IconClock size={12} />
                      <span>Daftar {formatDateTime(m.created_at)}</span>
                    </span>
                    {isOwner && tab === 'active' && isPromotedAdmin && adminInfo?.email && (
                      <span className="chip">
                        <IconMail size={12} />
                        <span>{adminInfo.email}</span>
                      </span>
                    )}
                  </div>

                  {m.status_reason && (
                    <div className="reason-box">
                      <strong>Alasan:</strong> {m.status_reason}
                    </div>
                  )}
                </div>

                <div className="actions">
                  {isOwner && tab === 'active' && (
                    isPromotedAdmin ? (
                      <button
                        className="btn ghost small"
                        disabled={busy}
                        onClick={() => { openAdminModal(m, 'demote'); }}
                      >
                        <IconShield size={14} />
                        <span>Kembalikan ke Anggota</span>
                      </button>
                    ) : (
                      <button
                        className="btn small"
                        disabled={busy}
                        onClick={() => { openAdminModal(m, 'promote'); }}
                      >
                        <IconShield size={14} />
                        <span>Jadikan Admin</span>
                      </button>
                    )
                  )}

                  {ACTIONS[tab].map(([status, label]) => (
                    <button
                      key={status}
                      className={`btn small ${NEEDS_REASON.has(status) ? 'ghost' : ''}`}
                      disabled={busy}
                      onClick={() => { choose(m, status); }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {target && (
        <Sheet
          title={target.status === 'rejected' ? 'Tolak pendaftaran' : 'Tangguhkan anggota'}
          onClose={() => {
            if (!busy) setTarget(null);
          }}
        >
          <p className="muted" style={{ marginBottom: 12 }}>
            Anggota: <strong style={{ color: 'var(--ink)' }}>{target.member.full_name}</strong>
          </p>
          <label className="field">
            Alasan (wajib, minimal 3 karakter)
            <textarea
              rows={3}
              placeholder="Tuliskan alasan penolakan atau penangguhan…"
              value={reason}
              onChange={(e) => { setReason(e.target.value); }}
            />
          </label>
          {error && (
            <div className="notice error" role="alert">
              <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}
          <div className="sheet-actions">
            <button className="btn ghost" disabled={busy} onClick={() => { setTarget(null); }}>
              Batal
            </button>
            <button
              className="btn danger"
              disabled={busy || reason.trim().length < 3}
              onClick={() => { void change(target.member, target.status, reason); }}
            >
              {busy && <span className="spinner" aria-hidden="true" />}
              <span>{busy ? 'Memproses…' : 'Simpan'}</span>
            </button>
          </div>
        </Sheet>
      )}

      {adminTarget && (
        <Sheet
          title={adminTarget.mode === 'promote' ? 'Jadikan Administrator' : 'Kembalikan ke Anggota'}
          onClose={() => {
            if (!busy) setAdminTarget(null);
          }}
        >
          <form onSubmit={submitAdminAction} className="stack">
            <p className="muted">
              Anggota: <strong style={{ color: 'var(--ink)' }}>{adminTarget.member.full_name}</strong>{' '}
              <span className="chip num" style={{ marginLeft: 4 }}>{adminTarget.member.member_no ?? '—'}</span>
            </p>

            {adminTarget.mode === 'promote' ? (
              <>
                <p className="muted" style={{ fontSize: '0.86rem' }}>
                  {hasExistingAdminAccount
                    ? 'Akun administrator sebelumnya ditemukan. Aktifkan kembali akses login ke dasbor admin.'
                    : 'Buat kredensial login agar anggota ini dapat masuk sebagai Administrator di halaman /login.'}
                </p>

                <label className="field">
                  Email Administrator
                  <div className="input-wrap">
                    <span className="input-icon">
                      <IconMail size={17} />
                    </span>
                    <input
                      type="email"
                      required
                      placeholder="admin@lowbytes.id"
                      value={adminEmail}
                      onChange={(e) => { setAdminEmail(e.target.value); }}
                    />
                  </div>
                </label>

                <label className="field">
                  {hasExistingAdminAccount ? 'Kata sandi baru (opsional)' : 'Kata sandi awal (min. 8 karakter)'}
                  <div className="input-wrap has-right">
                    <span className="input-icon">
                      <IconLock size={17} />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required={!hasExistingAdminAccount}
                      minLength={hasExistingAdminAccount && adminPassword.length === 0 ? undefined : 8}
                      placeholder={hasExistingAdminAccount ? 'Kosongkan jika tetap pakai sandi lama' : 'Minimal 8 karakter'}
                      value={adminPassword}
                      onChange={(e) => { setAdminPassword(e.target.value); }}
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
              </>
            ) : (
              <div className="notice error" style={{ margin: 0 }}>
                <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
                <span>
                  Akses login administrator untuk <strong>{adminTarget.existing?.email}</strong> akan dinonaktifkan dan akun kembali menjadi anggota biasa.
                </span>
              </div>
            )}

            {error && (
              <div className="notice error" role="alert" style={{ margin: 0 }}>
                <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <div className="sheet-actions" style={{ marginTop: 4 }}>
              <button type="button" className="btn ghost" disabled={busy} onClick={() => { setAdminTarget(null); }}>
                Batal
              </button>
              <button
                type="submit"
                className={`btn ${adminTarget.mode === 'demote' ? 'danger' : ''}`}
                disabled={busy}
              >
                {busy && <span className="spinner" aria-hidden="true" />}
                <span>
                  {busy
                    ? 'Memproses…'
                    : adminTarget.mode === 'promote'
                      ? 'Aktifkan Admin'
                      : 'Ya, Kembalikan'}
                </span>
              </button>
            </div>
          </form>
        </Sheet>
      )}
    </>
  );
}
