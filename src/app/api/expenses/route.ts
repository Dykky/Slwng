import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const createExpenseSchema = z.object({
  date: z.string().min(1, "Tanggal wajib diisi"),
  description: z.string().trim().min(2, "Keterangan minimal 2 karakter").max(200),
  category: z.string().trim().min(2, "Kategori wajib diisi").max(60),
  amount: z.number().int().min(100, "Nominal minimal Rp100").max(100000000),
});

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input pengeluaran tidak valid" },
        { status: 400 }
      );
    }

    const parsedDate = new Date(parsed.data.date);
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: "Format tanggal tidak valid" }, { status: 400 });
    }

    const expense = await prisma.expense.create({
      data: {
        date: parsedDate,
        description: parsed.data.description,
        category: parsed.data.category,
        amount: parsed.data.amount,
        recordedById: user.id,
      },
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    console.error("Create expense error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat pengeluaran." },
      { status: 500 }
    );
  }
}
