import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const updateCashSchema = z.object({
  amount: z.number().int().min(100).max(50000000).optional(),
  date: z.string().optional(),
  notes: z.string().trim().max(200).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  try {
    const { id } = await context.params;
    const existing = await prisma.cashTransaction.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Transaksi kas tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateCashSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data: {
      amount?: number;
      date?: Date;
      notes?: string | null;
      recordedById: string;
    } = { recordedById: user.id };

    if (parsed.data.amount !== undefined) data.amount = parsed.data.amount;
    if (parsed.data.date) {
      const d = new Date(parsed.data.date);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Format tanggal tidak valid" }, { status: 400 });
      }
      data.date = d;
    }
    if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;

    const updated = await prisma.cashTransaction.update({ where: { id }, data });
    return NextResponse.json({ transaction: updated });
  } catch (error) {
    console.error("Update cash tx error:", error);
    return NextResponse.json({ error: "Gagal mengubah transaksi kas." }, { status: 500 });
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
    await prisma.cashTransaction.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete cash tx error:", error);
    return NextResponse.json({ error: "Gagal menghapus transaksi kas." }, { status: 500 });
  }
}
