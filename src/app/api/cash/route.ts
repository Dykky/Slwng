import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const createCashSchema = z.object({
  memberId: z.string().min(1, "Anggota wajib dipilih"),
  activityId: z.string().optional().nullable(),
  amount: z.number().int().min(100, "Nominal minimal Rp100").max(50000000),
  date: z.string().min(1, "Tanggal wajib diisi"),
  notes: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createCashSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input kas tidak valid" },
        { status: 400 }
      );
    }

    const parsedDate = new Date(parsed.data.date);
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: "Format tanggal tidak valid" }, { status: 400 });
    }

    const tx = await prisma.cashTransaction.create({
      data: {
        memberId: parsed.data.memberId,
        activityId: parsed.data.activityId || null,
        amount: parsed.data.amount,
        date: parsedDate,
        notes: parsed.data.notes || null,
        recordedById: user.id,
      },
    });

    return NextResponse.json({ transaction: tx }, { status: 201 });
  } catch (error) {
    console.error("Create cash tx error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat transaksi kas." },
      { status: 500 }
    );
  }
}
