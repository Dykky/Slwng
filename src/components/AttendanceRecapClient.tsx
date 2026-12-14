"use client";

import { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { formatDateID } from "@/lib/format";

interface RecapRow {
  memberId: string;
  fullName: string;
  gradeClass: string;
  squad: string;
  status: "ACTIVE" | "INACTIVE";
  hadir: number;
  izin: number;
  sakit: number;
  alfa: number;
  total: number;
  percentage: number;
}

interface ActivityOption {
  id: string;
  name: string;
  date: string;
}

export default function AttendanceRecapClient() {
  const [rows, setRows] = useState<RecapRow[]>([]);
  const [activities, setActivities] = useState<ActivityOption[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [activityId, setActivityId] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRecap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (activityId !== "ALL") {
        params.set("activityId", activityId);
      } else {
        if (from) params.set("from", from);
        if (to) params.set("to", to);
      }
      const res = await fetch(`/api/reports/attendance?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat rekap kehadiran.");
      } else {
        setRows(data.rows || []);
        setActivities(data.activities || []);
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [from, to, activityId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchRecap();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchRecap]);

  function handleExport(format: "csv" | "xlsx") {
    const exportData = rows.map((r) => ({
      "Nama Lengkap": r.fullName,
      "Kelas/Tingkat": r.gradeClass,
      "Regu/Sangga": r.squad,
      Status: r.status === "ACTIVE" ? "Aktif" : "Nonaktif/Alumni",
      Hadir: r.hadir,
      Izin: r.izin,
      Sakit: r.sakit,
      Alfa: r.alfa,
      "Total Pertemuan": r.total,
      "Persentase Hadir (%)": r.percentage,
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Kehadiran");

    if (format === "csv") {
      XLSX.writeFile(wb, "rekap-kehadiran-pramuka.csv", { bookType: "csv" });
    } else {
      XLSX.writeFile(wb, "rekap-kehadiran-pramuka.xlsx", { bookType: "xlsx" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Rekap Kehadiran</h1>
          <p className="mt-1 text-sm text-muted">
            Ringkasan kehadiran per anggota berdasarkan rentang tanggal atau kegiatan tertentu.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => handleExport("csv")}
            className="min-h-[44px] rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
          >
            Ekspor CSV
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => handleExport("xlsx")}
            className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
          >
            Ekspor Excel
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="rounded-xl border border-border bg-surface p-4 grid grid-cols-1 gap-3 sm:grid-cols-4 items-end">
        <div>
          <label htmlFor="recap-activity" className="block text-xs font-semibold text-muted mb-1">
            Per Kegiatan
          </label>
          <select
            id="recap-activity"
            value={activityId}
            onChange={(e) => setActivityId(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
          >
            <option value="ALL">Semua Kegiatan (Rentang Tanggal)</option>
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({formatDateID(a.date)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="recap-from" className="block text-xs font-semibold text-muted mb-1">
            Dari Tanggal
          </label>
          <input
            id="recap-from"
            type="date"
            disabled={activityId !== "ALL"}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm disabled:opacity-50"
          />
        </div>

        <div>
          <label htmlFor="recap-to" className="block text-xs font-semibold text-muted mb-1">
            Sampai Tanggal
          </label>
          <input
            id="recap-to"
            type="date"
            disabled={activityId !== "ALL"}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm disabled:opacity-50"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setActivityId("ALL");
            setFrom("");
            setTo("");
          }}
          className="min-h-[44px] rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-stone-100 cursor-pointer"
        >
          Reset Filter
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

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          Menghitung rekap kehadiran...
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          Belum ada data anggota atau presensi untuk ditampilkan.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {rows.map((r) => (
              <div
                key={r.memberId}
                className="rounded-xl border border-border bg-surface p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-foreground">{r.fullName}</p>
                    <p className="text-xs text-muted">
                      {r.gradeClass} · {r.squad}
                    </p>
                  </div>
                  <span className="rounded-md bg-green-100 px-2.5 py-1 text-xs font-bold text-green-900 tabular-nums">
                    {r.percentage}% Hadir
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-border text-center text-xs">
                  <div>
                    <p className="text-muted">Hadir</p>
                    <p className="font-bold text-green-800 tabular-nums">{r.hadir}</p>
                  </div>
                  <div>
                    <p className="text-muted">Izin</p>
                    <p className="font-bold text-blue-800 tabular-nums">{r.izin}</p>
                  </div>
                  <div>
                    <p className="text-muted">Sakit</p>
                    <p className="font-bold text-amber-800 tabular-nums">{r.sakit}</p>
                  </div>
                  <div>
                    <p className="text-muted">Alfa</p>
                    <p className="font-bold text-red-800 tabular-nums">{r.alfa}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-stone-100 text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3">Kelas / Regu</th>
                  <th className="px-4 py-3 text-center">Hadir</th>
                  <th className="px-4 py-3 text-center">Izin</th>
                  <th className="px-4 py-3 text-center">Sakit</th>
                  <th className="px-4 py-3 text-center">Alfa</th>
                  <th className="px-4 py-3 text-right">Persentase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.memberId} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {r.fullName}
                      {r.status === "INACTIVE" && (
                        <span className="ml-2 text-xs font-normal text-muted">
                          (Alumni)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {r.gradeClass} · {r.squad}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-green-800 tabular-nums">
                      {r.hadir}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-blue-800 tabular-nums">
                      {r.izin}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-amber-800 tabular-nums">
                      {r.sakit}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-red-800 tabular-nums">
                      {r.alfa}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-foreground tabular-nums">
                      {r.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
