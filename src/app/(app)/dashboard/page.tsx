import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDateID, formatRupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [
    setting,
    activeMembersCount,
    inactiveMembersCount,
    activitiesCount,
    cashSum,
    expenseSum,
    recentActivities,
    recentCash,
    recentExpenses,
  ] = await Promise.all([
    prisma.appSetting.findUnique({ where: { id: "default" } }),
    prisma.member.count({ where: { status: "ACTIVE" } }),
    prisma.member.count({ where: { status: "INACTIVE" } }),
    prisma.activity.count(),
    prisma.cashTransaction.aggregate({ _sum: { amount: true } }),
    prisma.expense.aggregate({ _sum: { amount: true } }),
    prisma.activity.findMany({
      take: 5,
      orderBy: { date: "desc" },
      include: {
        _count: { select: { attendances: true, cashTransactions: true } },
      },
    }),
    prisma.cashTransaction.findMany({
      take: 5,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: {
        member: { select: { fullName: true } },
        recordedBy: { select: { name: true } },
      },
    }),
    prisma.expense.findMany({
      take: 5,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: {
        recordedBy: { select: { name: true } },
      },
    }),
  ]);

  const initialBalance = setting?.initialCashBalance ?? 0;
  const totalCashIn = cashSum._sum.amount ?? 0;
  const totalExpense = expenseSum._sum.amount ?? 0;
  const finalBalance = initialBalance + totalCashIn - totalExpense;

  const mutations = [
    ...recentCash.map((c) => ({
      id: `in-${c.id}`,
      date: c.date,
      type: "MASUK" as const,
      label: `Kas: ${c.member.fullName}`,
      sub: c.notes || "Pembayaran kas",
      amount: c.amount,
      recorder: c.recordedBy.name,
    })),
    ...recentExpenses.map((e) => ({
      id: `out-${e.id}`,
      date: e.date,
      type: "KELUAR" as const,
      label: e.description,
      sub: e.category,
      amount: e.amount,
      recorder: e.recordedBy.name,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            Ringkasan kondisi kas dan kegiatan operasional gugus depan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/activities"
            className="inline-flex items-center justify-center min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover transition-colors"
          >
            Input Presensi & Kas
          </Link>
          <Link
            href="/finance"
            className="inline-flex items-center justify-center min-h-[44px] rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-stone-100 transition-colors"
          >
            Catat Pengeluaran
          </Link>
        </div>
      </div>

      {/* Ringkasan Saldo Utama */}
      <section aria-label="Ringkasan Keuangan" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-5 md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Saldo Kas Akhir Saat Ini
          </p>
          <p className="mt-2 text-3xl font-bold text-foreground tabular-nums">
            {formatRupiah(finalBalance)}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2 border-t border-border pt-3 text-sm sm:grid-cols-3">
            <div>
              <span className="text-muted">Saldo Awal: </span>
              <span className="font-semibold text-foreground tabular-nums">
                {formatRupiah(initialBalance)}
              </span>
            </div>
            <div>
              <span className="text-muted">Total Masuk: </span>
              <span className="font-semibold text-green-800 tabular-nums">
                +{formatRupiah(totalCashIn)}
              </span>
            </div>
            <div>
              <span className="text-muted">Total Keluar: </span>
              <span className="font-semibold text-red-800 tabular-nums">
                -{formatRupiah(totalExpense)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Data Anggota & Giat
            </p>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted">Anggota Aktif</span>
                <span className="text-lg font-bold text-foreground tabular-nums">
                  {activeMembersCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Nonaktif / Alumni</span>
                <span className="font-medium text-muted tabular-nums">
                  {inactiveMembersCount}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <span className="text-muted">Total Kegiatan</span>
                <span className="font-bold text-foreground tabular-nums">
                  {activitiesCount}
                </span>
              </div>
            </div>
          </div>
          <Link
            href="/members"
            className="mt-4 inline-flex items-center justify-center min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-stone-100"
          >
            Kelola Data Anggota
          </Link>
        </div>
      </section>

      {/* Dua Kolom: Kegiatan Terbaru & Mutasi Kas Terbaru */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-foreground">
              Kegiatan Terbaru
            </h2>
            <Link
              href="/activities"
              className="text-sm font-semibold text-brand hover:underline"
            >
              Lihat Semua
            </Link>
          </div>

          {recentActivities.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center">
              <p className="text-sm text-muted">
                Belum ada kegiatan yang tercatat.
              </p>
              <Link
                href="/activities"
                className="mt-3 inline-flex items-center justify-center min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
              >
                Buat Kegiatan Pertama
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentActivities.map((act) => (
                <li key={act.id} className="py-3 first:pt-0 last:pb-0">
                  <Link
                    href={`/activities/${act.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg p-1.5 -mx-1.5 hover:bg-stone-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {act.name}
                      </p>
                      <p className="text-xs text-muted">
                        {formatDateID(act.date)} · {act._count.attendances} absensi ·{" "}
                        {act._count.cashTransactions} bayar kas
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-border px-2.5 py-1 text-xs font-semibold text-foreground">
                      Buka
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-foreground">
              Mutasi Kas Terbaru
            </h2>
            <Link
              href="/finance"
              className="text-sm font-semibold text-brand hover:underline"
            >
              Lihat Rekap
            </Link>
          </div>

          {mutations.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center">
              <p className="text-sm text-muted">
                Belum ada transaksi kas masuk maupun pengeluaran.
              </p>
              <Link
                href="/finance"
                className="mt-3 inline-flex items-center justify-center min-h-[44px] rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-stone-100"
              >
                Buka Halaman Kas
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {mutations.map((m) => (
                <li
                  key={m.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {m.label}
                    </p>
                    <p className="text-xs text-muted truncate">
                      {formatDateID(m.date)} · {m.sub} · Oleh: {m.recorder}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      m.type === "MASUK" ? "text-green-800" : "text-red-800"
                    }`}
                  >
                    {m.type === "MASUK" ? "+" : "-"}
                    {formatRupiah(m.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
