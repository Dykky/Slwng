"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDateLongID, formatRupiah } from "@/lib/format";

type AttendanceStatus = "HADIR" | "IZIN" | "SAKIT" | "ALFA";

interface Member {
  id: string;
  fullName: string;
  gradeClass: string;
  squad: string;
}

interface ExistingAttendance {
  id: string;
  memberId: string;
  status: AttendanceStatus;
  notes: string | null;
  recordedBy: { name: string };
}

interface CashTx {
  id: string;
  memberId: string;
  amount: number;
  date: string;
  notes: string | null;
  member: { fullName: string; squad: string };
  recordedBy: { name: string };
}

interface ActivityDetail {
  id: string;
  name: string;
  date: string;
  notes: string | null;
  attendances: ExistingAttendance[];
  cashTransactions: CashTx[];
}

interface RowDraft {
  status: AttendanceStatus;
  payCash: boolean;
  cashAmount: string;
  cashNotes: string;
}

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; activeClass: string }[] = [
  { value: "HADIR", label: "Hadir", activeClass: "bg-green-700 text-white border-green-700" },
  { value: "IZIN", label: "Izin", activeClass: "bg-blue-700 text-white border-blue-700" },
  { value: "SAKIT", label: "Sakit", activeClass: "bg-amber-700 text-white border-amber-700" },
  { value: "ALFA", label: "Alfa", activeClass: "bg-red-700 text-white border-red-700" },
];

export default function ActivityDetailClient({ activityId }: { activityId: string }) {
  const [activity, setActivity] = useState<ActivityDetail | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [defaultCash, setDefaultCash] = useState(2000);
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});

  const [search, setSearch] = useState("");
  const [squadFilter, setSquadFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/activities/${activityId}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat detail kegiatan.");
        return;
      }

      const act: ActivityDetail = data.activity;
      const activeList: Member[] = data.activeMembers || [];
      const defCash: number = data.defaultCashAmount ?? 2000;

      setActivity(act);
      setMembers(activeList);
      setDefaultCash(defCash);

      const attMap = new Map(act.attendances.map((a) => [a.memberId, a]));
      const initialDrafts: Record<string, RowDraft> = {};
      for (const m of activeList) {
        const existing = attMap.get(m.id);
        initialDrafts[m.id] = {
          status: existing?.status ?? "HADIR",
          payCash: false,
          cashAmount: String(defCash),
          cashNotes: "",
        };
      }
      setDrafts(initialDrafts);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchDetail();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchDetail]);

  const squads = useMemo(() => {
    return Array.from(new Set(members.map((m) => m.squad).filter(Boolean))).sort();
  }, [members]);

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (squadFilter !== "ALL" && m.squad !== squadFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !m.fullName.toLowerCase().includes(q) &&
          !m.squad.toLowerCase().includes(q) &&
          !m.gradeClass.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [members, squadFilter, search]);

  const summary = useMemo(() => {
    let hadir = 0;
    let izin = 0;
    let sakit = 0;
    let alfa = 0;
    let cashTotal = 0;
    let cashCount = 0;

    for (const m of members) {
      const d = drafts[m.id];
      if (!d) continue;
      if (d.status === "HADIR") hadir++;
      else if (d.status === "IZIN") izin++;
      else if (d.status === "SAKIT") sakit++;
      else if (d.status === "ALFA") alfa++;

      if (d.payCash) {
        const amt = parseInt(d.cashAmount, 10) || 0;
        if (amt > 0) {
          cashTotal += amt;
          cashCount++;
        }
      }
    }
    return { hadir, izin, sakit, alfa, cashTotal, cashCount };
  }, [members, drafts]);

  function setAllHadir() {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const m of filteredMembers) {
        const current = next[m.id] || {
          status: "HADIR",
          payCash: false,
          cashAmount: String(defaultCash),
          cashNotes: "",
        };
        next[m.id] = { ...current, status: "HADIR" };
      }
      return next;
    });
  }

  function updateDraft(memberId: string, patch: Partial<RowDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [memberId]: {
        ...(prev[memberId] || {
          status: "HADIR",
          payCash: false,
          cashAmount: String(defaultCash),
          cashNotes: "",
        }),
        ...patch,
      },
    }));
  }

  async function handleSaveAll() {
    if (members.length === 0) return;
    setSaving(true);
    setError(null);
    setFeedback(null);

    try {
      const items = members.map((m) => {
        const d = drafts[m.id];
        return {
          memberId: m.id,
          status: d?.status ?? "HADIR",
          payCash: Boolean(d?.payCash),
          cashAmount: d?.payCash ? Math.max(0, parseInt(d.cashAmount || "0", 10) || 0) : 0,
          cashNotes: d?.cashNotes?.trim() || undefined,
        };
      });

      const res = await fetch(`/api/activities/${activityId}/attendance-cash`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan presensi & kas.");
      } else {
        setFeedback(
          `Tersimpan: ${data.savedAttendance} presensi anggota dan ${data.savedCash} pembayaran kas baru.`
        );
        await fetchDetail();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCashTx(txId: string) {
    if (!window.confirm("Hapus catatan pembayaran kas ini?")) return;
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/cash/${txId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menghapus transaksi kas.");
      } else {
        setFeedback("Transaksi kas berhasil dihapus.");
        await fetchDetail();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
        Memuat data kegiatan & daftar anggota...
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center space-y-3">
        <p className="text-sm text-red-900">{error || "Kegiatan tidak ditemukan."}</p>
        <Link
          href="/activities"
          className="inline-flex items-center min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-semibold"
        >
          Kembali ke Daftar Kegiatan
        </Link>
      </div>
    );
  }

  const totalCollectedInActivity = activity.cashTransactions.reduce(
    (sum, t) => sum + t.amount,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/activities"
            className="text-sm font-semibold text-brand hover:underline"
          >
            ← Kembali ke Daftar Kegiatan
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-foreground">{activity.name}</h1>
          <p className="mt-0.5 text-sm text-muted">{formatDateLongID(activity.date)}</p>
          {activity.notes && (
            <p className="mt-1 text-sm text-muted">Catatan: {activity.notes}</p>
          )}
        </div>
        <button
          type="button"
          onClick={handleSaveAll}
          disabled={saving || members.length === 0}
          className="min-h-[44px] rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer shrink-0"
        >
          {saving ? "Menyimpan..." : "Simpan Presensi & Kas"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900">
          {feedback}
        </div>
      )}

      {/* Ringkasan Cepat Presensi & Kas */}
      <div className="rounded-xl border border-border bg-surface p-4 grid grid-cols-2 gap-3 sm:grid-cols-5 text-sm">
        <div>
          <p className="text-xs text-muted">Hadir</p>
          <p className="text-lg font-bold text-green-800 tabular-nums">{summary.hadir}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Izin / Sakit</p>
          <p className="text-lg font-bold text-blue-800 tabular-nums">
            {summary.izin + summary.sakit}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Alfa</p>
          <p className="text-lg font-bold text-red-800 tabular-nums">{summary.alfa}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Input Kas Baru</p>
          <p className="text-lg font-bold text-foreground tabular-nums">
            {formatRupiah(summary.cashTotal)}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <p className="text-xs text-muted">Terkumpul di Giat Ini</p>
          <p className="text-lg font-bold text-brand tabular-nums">
            {formatRupiah(totalCollectedInActivity)}
          </p>
        </div>
      </div>

      {/* Kontrol Lapangan */}
      <div className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 flex-1">
          <div>
            <label htmlFor="att-search" className="block text-xs font-semibold text-muted mb-1">
              Cari Anggota
            </label>
            <input
              id="att-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nama atau kelas..."
              className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="att-squad" className="block text-xs font-semibold text-muted mb-1">
              Filter Regu / Sangga
            </label>
            <select
              id="att-squad"
              value={squadFilter}
              onChange={(e) => setSquadFilter(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            >
              <option value="ALL">Semua Regu/Sangga</option>
              {squads.map((sq) => (
                <option key={sq} value={sq}>
                  {sq}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={setAllHadir}
          className="min-h-[44px] rounded-lg border border-brand bg-green-50 px-4 py-2 text-sm font-semibold text-brand hover:bg-green-100 cursor-pointer shrink-0"
        >
          Set Semua Hadir
        </button>
      </div>

      {/* Daftar Anggota Aktif untuk Absen + Kas */}
      {members.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center space-y-3">
          <p className="text-sm text-muted">
            Belum ada anggota berstatus Aktif. Tambahkan anggota terlebih dahulu.
          </p>
          <Link
            href="/members"
            className="inline-flex items-center min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white"
          >
            Kelola Anggota
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMembers.map((m) => {
            const draft = drafts[m.id] || {
              status: "HADIR" as AttendanceStatus,
              payCash: false,
              cashAmount: String(defaultCash),
              cashNotes: "",
            };
            const paidCount = activity.cashTransactions.filter(
              (t) => t.memberId === m.id
            ).length;

            return (
              <div
                key={m.id}
                className="rounded-xl border border-border bg-surface p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-foreground">{m.fullName}</p>
                    <p className="text-xs text-muted">
                      {m.gradeClass} · {m.squad}
                    </p>
                  </div>
                  {paidCount > 0 && (
                    <span className="rounded-md bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-900">
                      Sudah tercatat bayar ({paidCount}x)
                    </span>
                  )}
                </div>

                {/* Tombol Status Kehadiran (min 44px tap target) */}
                <div
                  role="group"
                  aria-label={`Status kehadiran ${m.fullName}`}
                  className="grid grid-cols-4 gap-2"
                >
                  {STATUS_OPTIONS.map((opt) => {
                    const selected = draft.status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateDraft(m.id, { status: opt.value })}
                        className={`min-h-[44px] rounded-lg border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          selected
                            ? opt.activeClass
                            : "border-border bg-background text-foreground hover:bg-stone-100"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Input Cepat Kas (Bebas, tidak terkunci status Hadir) */}
                <div className="border-t border-border pt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={draft.payCash}
                      onChange={(e) =>
                        updateDraft(m.id, { payCash: e.target.checked })
                      }
                      className="h-5 w-5 rounded border-border accent-brand"
                    />
                    <span className="text-sm font-semibold text-foreground">
                      Bayar Kas Sekarang
                    </span>
                  </label>

                  {draft.payCash && (
                    <div className="flex flex-1 flex-col gap-2 sm:flex-row">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-muted">Rp</span>
                        <input
                          type="number"
                          min={0}
                          step={500}
                          aria-label={`Nominal kas ${m.fullName}`}
                          value={draft.cashAmount}
                          onChange={(e) =>
                            updateDraft(m.id, { cashAmount: e.target.value })
                          }
                          className="w-32 min-h-[44px] rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-semibold tabular-nums"
                        />
                      </div>
                      <input
                        type="text"
                        aria-label={`Catatan kas ${m.fullName}`}
                        value={draft.cashNotes}
                        onChange={(e) =>
                          updateDraft(m.id, { cashNotes: e.target.value })
                        }
                        placeholder="Catatan (mis. Rapel 2 minggu)"
                        className="flex-1 min-h-[44px] rounded-lg border border-border bg-surface px-3 py-1.5 text-sm"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className="w-full sm:w-auto min-h-[44px] rounded-lg bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Menyimpan..." : "Simpan Presensi & Kas"}
            </button>
          </div>
        </div>
      )}

      {/* Riwayat Pembayaran Kas pada Kegiatan Ini */}
      <section className="rounded-xl border border-border bg-surface p-5 space-y-3">
        <h2 className="text-base font-bold text-foreground">
          Transaksi Kas Tercatat pada Kegiatan Ini ({activity.cashTransactions.length})
        </h2>
        {activity.cashTransactions.length === 0 ? (
          <p className="text-sm text-muted">
            Belum ada pembayaran kas yang dicatat pada kegiatan ini.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {activity.cashTransactions.map((tx) => (
              <li
                key={tx.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {tx.member.fullName}{" "}
                    <span className="font-normal text-muted">({tx.member.squad})</span>
                  </p>
                  <p className="text-xs text-muted">
                    {tx.notes || "Kas rutin"} · Diinput oleh: {tx.recordedBy.name}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold text-green-800 tabular-nums">
                    +{formatRupiah(tx.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCashTx(tx.id)}
                    className="min-h-[36px] rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-900 hover:bg-red-100 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
