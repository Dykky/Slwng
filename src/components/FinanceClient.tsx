"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { formatDateID, formatRupiah, toInputDate } from "@/lib/format";

interface FinanceSummary {
  initialCashBalance: number;
  defaultCashAmount: number;
  totalCashInAll: number;
  totalExpenseAll: number;
  finalBalance: number;
  filteredCashIn: number;
  filteredExpense: number;
}

interface LedgerItem {
  id: string;
  kind: "MASUK" | "KELUAR";
  date: string;
  description: string;
  category: string;
  notes: string;
  amount: number;
  recorder: string;
}

interface MemberOption {
  id: string;
  fullName: string;
  squad: string;
}

interface ActivityOption {
  id: string;
  name: string;
  date: string;
}

const EXPENSE_CATEGORIES = [
  "Perlengkapan",
  "Konsumsi",
  "Lomba",
  "Administrasi",
  "Transportasi",
  "Lainnya",
];

export default function FinanceClient() {
  const [summary, setSummary] = useState<FinanceSummary>({
    initialCashBalance: 0,
    defaultCashAmount: 2000,
    totalCashInAll: 0,
    totalExpenseAll: 0,
    finalBalance: 0,
    filteredCashIn: 0,
    filteredExpense: 0,
  });
  const [ledger, setLedger] = useState<LedgerItem[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [activities, setActivities] = useState<ActivityOption[]>([]);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Panel aktif: none | expense | cash | settings
  const [activePanel, setActivePanel] = useState<
    "none" | "expense" | "cash" | "settings"
  >("none");
  const [submitting, setSubmitting] = useState(false);

  // Form Pengeluaran
  const [expDate, setExpDate] = useState(toInputDate(new Date()));
  const [expDesc, setExpDesc] = useState("");
  const [expCat, setExpCat] = useState("Perlengkapan");
  const [expAmount, setExpAmount] = useState("");

  // Form Kas Manual / Rapel
  const [cashMemberId, setCashMemberId] = useState("");
  const [cashActivityId, setCashActivityId] = useState("");
  const [cashDate, setCashDate] = useState(toInputDate(new Date()));
  const [cashAmount, setCashAmount] = useState("2000");
  const [cashNotes, setCashNotes] = useState("");

  // Form Pengaturan Saldo Awal & Default Kas
  const [setOrgName, setSetOrgName] = useState("");
  const [setInitialBalance, setSetInitialBalance] = useState("0");
  const [setDefaultCash, setSetDefaultCash] = useState("2000");

  const fetchFinance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      const [finRes, setRes] = await Promise.all([
        fetch(`/api/reports/finance?${params.toString()}`),
        fetch("/api/settings"),
      ]);

      const finData = await finRes.json();
      const setData = await setRes.json();

      if (!finRes.ok) {
        setError(finData.error || "Gagal memuat data keuangan.");
      } else {
        setSummary(finData.summary);
        setLedger(finData.ledger || []);
        setMembers(finData.activeMembers || []);
        setActivities(finData.activities || []);
        setCashAmount(String(finData.summary.defaultCashAmount ?? 2000));
      }

      if (setRes.ok && setData.setting) {
        setSetOrgName(setData.setting.organizationName || "Gugus Depan Pramuka");
        setSetInitialBalance(String(setData.setting.initialCashBalance ?? 0));
        setSetDefaultCash(String(setData.setting.defaultCashAmount ?? 2000));
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchFinance();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchFinance]);

  async function handleAddExpense(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: expDate,
          description: expDesc,
          category: expCat,
          amount: parseInt(expAmount, 10) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mencatat pengeluaran.");
      } else {
        setFeedback("Pengeluaran berhasil dicatat.");
        setExpDesc("");
        setExpAmount("");
        setActivePanel("none");
        await fetchFinance();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddManualCash(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: cashMemberId,
          activityId: cashActivityId || null,
          date: cashDate,
          amount: parseInt(cashAmount, 10) || 0,
          notes: cashNotes || "Pembayaran kas / rapel",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mencatat pemasukan kas.");
      } else {
        setFeedback("Pembayaran kas berhasil dicatat.");
        setCashNotes("");
        setActivePanel("none");
        await fetchFinance();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: setOrgName,
          initialCashBalance: parseInt(setInitialBalance, 10) || 0,
          defaultCashAmount: parseInt(setDefaultCash, 10) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan pengaturan kas.");
      } else {
        setFeedback("Saldo awal dan pengaturan kas berhasil diperbarui.");
        setActivePanel("none");
        await fetchFinance();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteLedgerItem(item: LedgerItem) {
    const label = item.kind === "MASUK" ? "pemasukan kas" : "pengeluaran";
    if (!window.confirm(`Hapus catatan ${label} "${item.description}"?`)) return;

    setError(null);
    setFeedback(null);
    try {
      const endpoint =
        item.kind === "MASUK" ? `/api/cash/${item.id}` : `/api/expenses/${item.id}`;
      const res = await fetch(endpoint, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menghapus transaksi.");
      } else {
        setFeedback("Transaksi berhasil dihapus.");
        await fetchFinance();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  function handleExport(format: "csv" | "xlsx") {
    const rows = ledger.map((item) => ({
      Tanggal: formatDateID(item.date),
      Jenis: item.kind === "MASUK" ? "Pemasukan Kas" : "Pengeluaran",
      Keterangan: item.description,
      "Kategori / Kegiatan": item.category,
      Catatan: item.notes,
      Nominal: item.kind === "MASUK" ? item.amount : -item.amount,
      Penginput: item.recorder,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Arus Kas");

    if (format === "csv") {
      XLSX.writeFile(wb, "rekap-kas-pramuka.csv", { bookType: "csv" });
    } else {
      XLSX.writeFile(wb, "rekap-kas-pramuka.xlsx", { bookType: "xlsx" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Kas & Pengeluaran</h1>
          <p className="mt-1 text-sm text-muted">
            Kelola saldo awal, pemasukan kas rapel/manual, pengeluaran, dan rekap arus kas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setActivePanel((p) => (p === "expense" ? "none" : "expense"))
            }
            className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer"
          >
            Catat Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === "cash" ? "none" : "cash"))}
            className="min-h-[44px] rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-stone-100 cursor-pointer"
          >
            Input Kas / Rapel
          </button>
          <button
            type="button"
            onClick={() =>
              setActivePanel((p) => (p === "settings" ? "none" : "settings"))
            }
            className="min-h-[44px] rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-stone-100 cursor-pointer"
          >
            Saldo Awal & Pengaturan
          </button>
        </div>
      </div>

      {/* Ringkasan Formula Saldo */}
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs font-semibold uppercase text-muted">Saldo Awal</p>
            <p className="mt-1 text-xl font-bold text-foreground tabular-nums">
              {formatRupiah(summary.initialCashBalance)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-muted">
              Total Pemasukan Kas
            </p>
            <p className="mt-1 text-xl font-bold text-green-800 tabular-nums">
              +{formatRupiah(summary.totalCashInAll)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-muted">
              Total Pengeluaran
            </p>
            <p className="mt-1 text-xl font-bold text-red-800 tabular-nums">
              -{formatRupiah(summary.totalExpenseAll)}
            </p>
          </div>
          <div className="border-t pt-3 sm:border-t-0 sm:pt-0 lg:border-l lg:pl-4 border-border">
            <p className="text-xs font-semibold uppercase text-accent">Saldo Akhir</p>
            <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">
              {formatRupiah(summary.finalBalance)}
            </p>
          </div>
        </div>
      </section>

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

      {/* Form Pengeluaran */}
      {activePanel === "expense" && (
        <form
          onSubmit={handleAddExpense}
          className="rounded-xl border border-border bg-surface p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-foreground">Catat Pengeluaran Kas</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="exp-date" className="block text-sm font-medium mb-1">
                Tanggal
              </label>
              <input
                id="exp-date"
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="exp-cat" className="block text-sm font-medium mb-1">
                Kategori
              </label>
              <select
                id="exp-cat"
                value={expCat}
                onChange={(e) => setExpCat(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-desc" className="block text-sm font-medium mb-1">
                Keterangan
              </label>
              <input
                id="exp-desc"
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Contoh: Beli tali pramuka 10 buah"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="exp-amount" className="block text-sm font-medium mb-1">
                Nominal (Rp)
              </label>
              <input
                id="exp-amount"
                type="number"
                required
                min={100}
                step={500}
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="50000"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Menyimpan..." : "Simpan Pengeluaran"}
            </button>
          </div>
        </form>
      )}

      {/* Form Input Kas Manual / Rapel */}
      {activePanel === "cash" && (
        <form
          onSubmit={handleAddManualCash}
          className="rounded-xl border border-border bg-surface p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-foreground">
            Input Kas Manual / Rapel Tunggakan
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="cash-member" className="block text-sm font-medium mb-1">
                Anggota
              </label>
              <select
                id="cash-member"
                required
                value={cashMemberId}
                onChange={(e) => setCashMemberId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Anggota --</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.squad})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cash-act" className="block text-sm font-medium mb-1">
                Kegiatan (Opsional)
              </label>
              <select
                id="cash-act"
                value={cashActivityId}
                onChange={(e) => setCashActivityId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              >
                <option value="">Tanpa Kegiatan (Rapel)</option>
                {activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cash-date" className="block text-sm font-medium mb-1">
                Tanggal Bayar
              </label>
              <input
                id="cash-date"
                type="date"
                required
                value={cashDate}
                onChange={(e) => setCashDate(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cash-amt" className="block text-sm font-medium mb-1">
                Nominal (Rp)
              </label>
              <input
                id="cash-amt"
                type="number"
                required
                min={100}
                step={500}
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cash-notes" className="block text-sm font-medium mb-1">
                Catatan
              </label>
              <input
                id="cash-notes"
                type="text"
                value={cashNotes}
                onChange={(e) => setCashNotes(e.target.value)}
                placeholder="Mis. Rapel 2 minggu"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Menyimpan..." : "Simpan Kas"}
            </button>
          </div>
        </form>
      )}

      {/* Pengaturan Saldo Awal & Default Kas */}
      {activePanel === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-border bg-surface p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-foreground">
            Pengaturan Saldo Awal & Nominal Default Kas
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="set-org" className="block text-sm font-medium mb-1">
                Nama Gugus Depan / Organisasi
              </label>
              <input
                id="set-org"
                type="text"
                required
                value={setOrgName}
                onChange={(e) => setSetOrgName(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-init" className="block text-sm font-medium mb-1">
                Saldo Awal Kas Fisik (Rp)
              </label>
              <input
                id="set-init"
                type="number"
                required
                min={0}
                step={1000}
                value={setInitialBalance}
                onChange={(e) => setSetInitialBalance(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="set-def" className="block text-sm font-medium mb-1">
                Nominal Default Kas per Pertemuan (Rp)
              </label>
              <input
                id="set-def"
                type="number"
                required
                min={0}
                step={500}
                value={setDefaultCash}
                onChange={(e) => setSetDefaultCash(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tanggal & Ekspor */}
      <div className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 flex-1">
          <div>
            <label htmlFor="fin-from" className="block text-xs font-semibold text-muted mb-1">
              Dari Tanggal
            </label>
            <input
              id="fin-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="fin-to" className="block text-xs font-semibold text-muted mb-1">
              Sampai Tanggal
            </label>
            <input
              id="fin-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
              className="w-full sm:w-auto min-h-[44px] rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-stone-100 cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={ledger.length === 0}
            onClick={() => handleExport("csv")}
            className="min-h-[44px] rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
          >
            Ekspor CSV
          </button>
          <button
            type="button"
            disabled={ledger.length === 0}
            onClick={() => handleExport("xlsx")}
            className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
          >
            Ekspor Excel
          </button>
        </div>
      </div>

      {/* Riwayat Arus Kas */}
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          Memuat riwayat arus kas...
        </div>
      ) : ledger.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          Belum ada mutasi kas masuk atau pengeluaran pada periode ini.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {ledger.map((item) => (
              <div
                key={`${item.kind}-${item.id}`}
                className="rounded-xl border border-border bg-surface p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">{item.description}</p>
                    <p className="text-xs text-muted">
                      {formatDateID(item.date)} · {item.category}
                    </p>
                    {item.notes && (
                      <p className="text-xs text-muted">{item.notes}</p>
                    )}
                    <p className="text-xs text-muted">Penginput: {item.recorder}</p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      item.kind === "MASUK" ? "text-green-800" : "text-red-800"
                    }`}
                  >
                    {item.kind === "MASUK" ? "+" : "-"}
                    {formatRupiah(item.amount)}
                  </span>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => handleDeleteLedgerItem(item)}
                    className="min-h-[36px] rounded-lg border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-900 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-stone-100 text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Kategori / Kegiatan</th>
                  <th className="px-4 py-3">Penginput</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ledger.map((item) => (
                  <tr key={`${item.kind}-${item.id}`} className="hover:bg-stone-50">
                    <td className="px-4 py-3 whitespace-nowrap text-muted">
                      {formatDateID(item.date)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {item.description}
                      {item.notes && (
                        <p className="text-xs font-normal text-muted">{item.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{item.category}</td>
                    <td className="px-4 py-3 text-muted">{item.recorder}</td>
                    <td
                      className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                        item.kind === "MASUK" ? "text-green-800" : "text-red-800"
                      }`}
                    >
                      {item.kind === "MASUK" ? "+" : "-"}
                      {formatRupiah(item.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteLedgerItem(item)}
                        className="min-h-[36px] rounded-lg border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-900 hover:bg-red-100 cursor-pointer"
                      >
                        Hapus
                      </button>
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
