"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { formatDateID, toInputDate } from "@/lib/format";

interface ActivityItem {
  id: string;
  name: string;
  date: string;
  notes: string | null;
  createdBy: { name: string } | null;
  _count: {
    attendances: number;
    cashTransactions: number;
  };
}

export default function ActivitiesList() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState(toInputDate(new Date()));
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/activities");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat daftar kegiatan.");
      } else {
        setActivities(data.activities || []);
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchActivities();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchActivities]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, date, notes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal membuat kegiatan.");
      } else {
        setFeedback(`Kegiatan "${data.activity.name}" berhasil dibuat.`);
        setName("");
        setNotes("");
        setShowForm(false);
        await fetchActivities();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: ActivityItem) {
    if (
      !window.confirm(
        `Hapus kegiatan "${item.name}"? Data presensi pada kegiatan ini juga akan terhapus.`
      )
    ) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/activities/${item.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menghapus kegiatan.");
      } else {
        setFeedback(`Kegiatan "${item.name}" berhasil dihapus.`);
        await fetchActivities();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Kegiatan & Presensi</h1>
          <p className="mt-1 text-sm text-muted">
            Buat jadwal latihan atau giat, lalu buka detailnya untuk absensi dan input kas di lapangan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer"
        >
          {showForm ? "Tutup Form" : "Buat Kegiatan Baru"}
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

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-border bg-surface p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-foreground">Tambah Kegiatan / Giat</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="act-name" className="block text-sm font-medium mb-1">
                Nama Kegiatan
              </label>
              <input
                id="act-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Latihan Rutin Mingguan"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="act-date" className="block text-sm font-medium mb-1">
                Tanggal
              </label>
              <input
                id="act-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="act-notes" className="block text-sm font-medium mb-1">
              Catatan (Opsional)
            </label>
            <textarea
              id="act-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Materi PBB dan simpul"
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-stone-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Menyimpan..." : "Simpan Kegiatan"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          Memuat daftar kegiatan...
        </div>
      ) : activities.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <p className="text-sm text-muted">
            Belum ada kegiatan yang dibuat. Klik &quot;Buat Kegiatan Baru&quot; untuk mulai mencatat presensi dan kas.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activities.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-base font-bold text-foreground">{item.name}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {formatDateID(item.date)} · {item._count.attendances} presensi ·{" "}
                  {item._count.cashTransactions} transaksi kas
                </p>
                {item.notes && (
                  <p className="mt-1 text-xs text-muted">{item.notes}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/activities/${item.id}`}
                  className="inline-flex items-center justify-center min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
                >
                  Absen & Kas
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  className="min-h-[44px] rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-900 hover:bg-red-100 cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
