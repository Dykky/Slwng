import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const updateExpenseSchema = z.object({
  date: z.string().optional(),
  description: z.string().trim().min(2).max(200).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  amount: z.number().int().min(100).max(100000000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  try {
    const { id } = await context.params;
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Pengeluaran tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data: {
      date?: Date;
      description?: string;
      category?: string;
      amount?: number;
      recordedById: string;
    } = { recordedById: user.id };

    if (parsed.data.date) {
      const d = new Date(parsed.data.date);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Format tanggal tidak valid" }, { status: 400 });
      }
      data.date = d;
    }
    if (parsed.data.description) data.description = parsed.data.description;
    if (parsed.data.category) data.category = parsed.data.category;
    if (parsed.data.amount !== undefined) data.amount = parsed.data.amount;

    const updated = await prisma.expense.update({ where: { id }, data });
    return NextResponse.json({ expense: updated });
  } catch (error) {
    console.error("Update expense error:", error);
    return NextResponse.json({ error: "Gagal memperbarui pengeluaran." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    await prisma.expense.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete expense error:", error);
    return NextResponse.json({ error: "Gagal menghapus pengeluaran." }, { status: 500 });
  }
}
