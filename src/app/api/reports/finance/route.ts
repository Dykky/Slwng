import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59`);
  const hasDateFilter = Boolean(from || to);

  const [
    setting,
    allCashSum,
    allExpenseSum,
    cashList,
    expenseList,
    activeMembers,
    activities,
  ] = await Promise.all([
    prisma.appSetting.findUnique({ where: { id: "default" } }),
    prisma.cashTransaction.aggregate({ _sum: { amount: true } }),
    prisma.expense.aggregate({ _sum: { amount: true } }),
    prisma.cashTransaction.findMany({
      where: hasDateFilter ? { date: dateFilter } : undefined,
      include: {
        member: { select: { fullName: true, squad: true } },
        activity: { select: { name: true } },
        recordedBy: { select: { name: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.expense.findMany({
      where: hasDateFilter ? { date: dateFilter } : undefined,
      include: {
        recordedBy: { select: { name: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.member.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, fullName: true, squad: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.activity.findMany({
      select: { id: true, name: true, date: true },
      orderBy: { date: "desc" },
      take: 30,
    }),
  ]);

  const initialCashBalance = setting?.initialCashBalance ?? 0;
  const defaultCashAmount = setting?.defaultCashAmount ?? 2000;
  const totalCashInAll = allCashSum._sum.amount ?? 0;
  const totalExpenseAll = allExpenseSum._sum.amount ?? 0;
  const finalBalance = initialCashBalance + totalCashInAll - totalExpenseAll;

  const filteredCashIn = cashList.reduce((acc, c) => acc + c.amount, 0);
  const filteredExpense = expenseList.reduce((acc, e) => acc + e.amount, 0);

  const ledger = [
    ...cashList.map((c) => ({
      id: c.id,
      kind: "MASUK" as const,
      date: c.date,
      description: `Kas: ${c.member.fullName}`,
      category: c.activity?.name || "Kas Manual / Rapel",
      notes: c.notes || "",
      amount: c.amount,
      recorder: c.recordedBy.name,
    })),
    ...expenseList.map((e) => ({
      id: e.id,
      kind: "KELUAR" as const,
      date: e.date,
      description: e.description,
      category: e.category,
      notes: "",
      amount: e.amount,
      recorder: e.recordedBy.name,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return NextResponse.json({
    summary: {
      initialCashBalance,
      defaultCashAmount,
      totalCashInAll,
      totalExpenseAll,
      finalBalance,
      filteredCashIn,
      filteredExpense,
    },
    ledger,
    activeMembers,
    activities,
  });
}
