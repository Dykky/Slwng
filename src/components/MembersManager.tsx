"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";

interface Member {
  id: string;
  fullName: string;
  gradeClass: string;
  squad: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

interface ImportPreviewRow {
  fullName: string;
  gradeClass: string;
  squad: string;
  status: "ACTIVE" | "INACTIVE";
}

export default function MembersManager() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ACTIVE");
  const [squadFilter, setSquadFilter] = useState("ALL");

  // Form tambah manual
  const [showAddForm, setShowAddForm] = useState(false);
  const [fullName, setFullName] = useState("");
  const [gradeClass, setGradeClass] = useState("");
  const [squad, setSquad] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Modal edit
  const [editing, setEditing] = useState<Member | null>(null);
  const [editName, setEditName] = useState("");
  const [editGrade, setEditGrade] = useState("");
  const [editSquad, setEditSquad] = useState("");
  const [editStatus, setEditStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  // Impor CSV/Excel
  const [showImport, setShowImport] = useState(false);
  const [importRows, setImportRows] = useState<ImportPreviewRow[]>([]);
  const [importError, setImportError] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/members");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat data anggota.");
      } else {
        setMembers(data.members || []);
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchMembers();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchMembers]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setEditing(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const squads = useMemo(() => {
    const set = new Set(members.map((m) => m.squad).filter(Boolean));
    return Array.from(set).sort();
  }, [members]);

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
      if (squadFilter !== "ALL" && m.squad !== squadFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          m.fullName.toLowerCase().includes(q) ||
          m.gradeClass.toLowerCase().includes(q) ||
          m.squad.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [members, statusFilter, squadFilter, search]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, gradeClass, squad, status: "ACTIVE" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan anggota.");
      } else {
        setFeedback(`Anggota "${data.member.fullName}" berhasil ditambahkan.`);
        setFullName("");
        setGradeClass("");
        setSquad("");
        setShowAddForm(false);
        await fetchMembers();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  function openEdit(m: Member) {
    setEditing(m);
    setEditName(m.fullName);
    setEditGrade(m.gradeClass);
    setEditSquad(m.squad);
    setEditStatus(m.status);
    setError(null);
    setFeedback(null);
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/members/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editName,
          gradeClass: editGrade,
          squad: editSquad,
          status: editStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memperbarui anggota.");
      } else {
        setFeedback(`Data "${data.member.fullName}" berhasil diperbarui.`);
        setEditing(null);
        await fetchMembers();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(m: Member) {
    const nextStatus = m.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/members/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengubah status anggota.");
      } else {
        setFeedback(
          `Status "${m.fullName}" diubah menjadi ${
            nextStatus === "ACTIVE" ? "Aktif" : "Nonaktif/Alumni"
          }.`
        );
        await fetchMembers();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  function handleDownloadTemplate() {
    const csvContent =
      "Nama Lengkap,Kelas/Tingkat,Regu/Sangga,Status\n" +
      "Budi Santoso,VII-A,Regu Rajawali,Aktif\n" +
      "Siti Aminah,VII-B,Regu Melati,Aktif\n";
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-anggota-pramuka.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setImportError(null);
    setImportRows([]);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
        defval: "",
      });

      const normalized: ImportPreviewRow[] = [];
      for (const row of rawRows) {
        const entries = Object.entries(row).reduce<Record<string, string>>(
          (acc, [k, v]) => {
            acc[k.trim().toLowerCase()] = String(v ?? "").trim();
            return acc;
          },
          {}
        );

        const rowName =
          entries["nama lengkap"] || entries["nama"] || entries["fullname"] || "";
        const rowGrade =
          entries["kelas/tingkat"] ||
          entries["kelas"] ||
          entries["tingkat"] ||
          entries["gradeclass"] ||
          "";
        const rowSquad =
          entries["regu/sangga"] ||
          entries["regu"] ||
          entries["sangga"] ||
          entries["squad"] ||
          "";
        const rawStatus = (entries["status"] || "aktif").toLowerCase();
        const rowStatus: "ACTIVE" | "INACTIVE" =
          rawStatus.includes("nonaktif") ||
          rawStatus.includes("alumni") ||
          rawStatus === "inactive"
            ? "INACTIVE"
            : "ACTIVE";

        if (rowName && rowGrade && rowSquad) {
          normalized.push({
            fullName: rowName,
            gradeClass: rowGrade,
            squad: rowSquad,
            status: rowStatus,
          });
        }
      }

      if (normalized.length === 0) {
        setImportError(
          "Tidak ada baris valid yang ditemukan. Pastikan kolom bernama: Nama Lengkap, Kelas/Tingkat, Regu/Sangga."
        );
        return;
      }

      setImportRows(normalized);
    } catch {
      setImportError("Gagal membaca file. Gunakan format .csv atau .xlsx yang valid.");
    }
  }

  async function handleConfirmImport() {
    if (importRows.length === 0) return;
    setSubmitting(true);
    setImportError(null);
    setFeedback(null);

    try {
      const res = await fetch("/api/members/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: importRows }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "Gagal mengimpor data anggota.");
      } else {
        setFeedback(`Berhasil mengimpor ${data.count} anggota baru.`);
        setImportRows([]);
        setShowImport(false);
        await fetchMembers();
      }
    } catch {
      setImportError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Manajemen Anggota</h1>
          <p className="mt-1 text-sm text-muted">
            Data anggota dientry manual atau diimpor dari CSV/Excel. Anggota yang lulus/keluar diubah ke Nonaktif/Alumni agar riwayat tetap utuh.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setShowImport((prev) => !prev);
              setShowAddForm(false);
            }}
            className="min-h-[44px] rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-stone-100 cursor-pointer"
          >
            {showImport ? "Tutup Impor" : "Impor CSV / Excel"}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setShowImport(false);
            }}
            className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer"
          >
            {showAddForm ? "Tutup Form" : "Tambah Anggota"}
          </button>
        </div>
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

      {/* Form Tambah Manual */}
      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-border bg-surface p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-foreground">Tambah Anggota Baru</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="m-name" className="block text-sm font-medium mb-1">
                Nama Lengkap
              </label>
              <input
                id="m-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Ahmad Fauzan"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="m-grade" className="block text-sm font-medium mb-1">
                Kelas / Tingkat
              </label>
              <input
                id="m-grade"
                type="text"
                required
                value={gradeClass}
                onChange={(e) => setGradeClass(e.target.value)}
                placeholder="Contoh: VII-A / Penggalang Ramu"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="m-squad" className="block text-sm font-medium mb-1">
                Regu / Sangga
              </label>
              <input
                id="m-squad"
                type="text"
                required
                value={squad}
                onChange={(e) => setSquad(e.target.value)}
                placeholder="Contoh: Regu Rajawali"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-stone-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Menyimpan..." : "Simpan Anggota"}
            </button>
          </div>
        </form>
      )}

      {/* Panel Impor CSV/Excel */}
      {showImport && (
        <section className="rounded-xl border border-border bg-surface p-5 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Impor Banyak Anggota (CSV / Excel)
              </h2>
              <p className="text-xs text-muted">
                Kolom wajib: Nama Lengkap, Kelas/Tingkat, Regu/Sangga. Kolom opsional: Status (Aktif / Nonaktif).
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="min-h-[44px] rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-stone-100 cursor-pointer"
            >
              Unduh Template CSV
            </button>
          </div>

          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileChange}
            className="block w-full text-sm text-foreground file:mr-4 file:min-h-[44px] file:rounded-lg file:border file:border-border file:bg-background file:px-4 file:py-2 file:text-sm file:font-semibold file:text-foreground hover:file:bg-stone-100"
          />

          {importError && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900">
              {importError}
            </div>
          )}

          {importRows.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-foreground">
                Pratinjau: {importRows.length} anggota siap diimpor
              </p>
              <div className="max-h-60 overflow-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-100 text-xs uppercase text-muted">
                    <tr>
                      <th className="px-3 py-2">Nama Lengkap</th>
                      <th className="px-3 py-2">Kelas/Tingkat</th>
                      <th className="px-3 py-2">Regu/Sangga</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {importRows.slice(0, 50).map((r, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-medium">{r.fullName}</td>
                        <td className="px-3 py-2">{r.gradeClass}</td>
                        <td className="px-3 py-2">{r.squad}</td>
                        <td className="px-3 py-2">
                          {r.status === "ACTIVE" ? "Aktif" : "Nonaktif/Alumni"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={submitting}
                  className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? "Mengimpor..."
                    : `Konfirmasi Impor ${importRows.length} Anggota`}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Filter & Pencarian */}
      <div className="rounded-xl border border-border bg-surface p-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="search-member" className="block text-xs font-semibold text-muted mb-1">
            Cari Nama / Kelas / Regu
          </label>
          <input
            id="search-member"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ketik kata kunci..."
            className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="filter-status" className="block text-xs font-semibold text-muted mb-1">
            Status Anggota
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
            }
            className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
          >
            <option value="ACTIVE">Aktif Saja</option>
            <option value="INACTIVE">Nonaktif / Alumni</option>
            <option value="ALL">Semua Status</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-squad" className="block text-xs font-semibold text-muted mb-1">
            Regu / Sangga
          </label>
          <select
            id="filter-squad"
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

      {/* Daftar Anggota */}
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          Memuat data anggota...
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <p className="text-sm text-muted">
            {members.length === 0
              ? "Belum ada data anggota. Tambahkan secara manual atau impor dari file CSV/Excel."
              : "Tidak ada anggota yang sesuai dengan filter pencarian."}
          </p>
        </div>
      ) : (
        <>
          {/* Tampilan Kartu Mobile (< md) */}
          <div className="space-y-3 md:hidden">
            {filteredMembers.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-border bg-surface p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-foreground">{m.fullName}</p>
                    <p className="text-sm text-muted">
                      {m.gradeClass} · {m.squad}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${
                      m.status === "ACTIVE"
                        ? "bg-green-100 text-green-900"
                        : "bg-stone-200 text-stone-800"
                    }`}
                  >
                    {m.status === "ACTIVE" ? "Aktif" : "Nonaktif/Alumni"}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(m)}
                    className="flex-1 min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium hover:bg-stone-100 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(m)}
                    className="flex-1 min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-stone-100 cursor-pointer"
                  >
                    {m.status === "ACTIVE" ? "Set Nonaktif" : "Aktifkan"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Tampilan Tabel Desktop (md+) */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-stone-100 text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3">Kelas / Tingkat</th>
                  <th className="px-4 py-3">Regu / Sangga</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredMembers.map((m) => (
                  <tr key={m.id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {m.fullName}
                    </td>
                    <td className="px-4 py-3 text-foreground">{m.gradeClass}</td>
                    <td className="px-4 py-3 text-foreground">{m.squad}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${
                          m.status === "ACTIVE"
                            ? "bg-green-100 text-green-900"
                            : "bg-stone-200 text-stone-800"
                        }`}
                      >
                        {m.status === "ACTIVE" ? "Aktif" : "Nonaktif/Alumni"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="min-h-[36px] rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold hover:bg-stone-100 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(m)}
                        className="min-h-[36px] rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-stone-100 cursor-pointer"
                      >
                        {m.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modal Edit Anggota */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-xl border border-border bg-surface p-6 space-y-4 shadow-lg"
          >
            <h2 id="edit-member-title" className="text-lg font-bold text-foreground">
              Edit Data Anggota
            </h2>
            <div>
              <label htmlFor="edit-m-name" className="block text-sm font-medium mb-1">
                Nama Lengkap
              </label>
              <input
                id="edit-m-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-m-grade" className="block text-sm font-medium mb-1">
                Kelas / Tingkat
              </label>
              <input
                id="edit-m-grade"
                type="text"
                required
                value={editGrade}
                onChange={(e) => setEditGrade(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-m-squad" className="block text-sm font-medium mb-1">
                Regu / Sangga
              </label>
              <input
                id="edit-m-squad"
                type="text"
                required
                value={editSquad}
                onChange={(e) => setEditSquad(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-m-status" className="block text-sm font-medium mb-1">
                Status
              </label>
              <select
                id="edit-m-status"
                value={editStatus}
                onChange={(e) =>
                  setEditStatus(e.target.value as "ACTIVE" | "INACTIVE")
                }
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              >
                <option value="ACTIVE">Aktif</option>
                <option value="INACTIVE">Nonaktif / Alumni</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-stone-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
