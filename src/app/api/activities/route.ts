import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const createActivitySchema = z.object({
  name: z.string().trim().min(2, "Nama kegiatan minimal 2 karakter").max(150),
  date: z.string().min(1, "Tanggal kegiatan wajib diisi"),
  notes: z.string().trim().max(500).optional(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const activities = await prisma.activity.findMany({
    orderBy: { date: "desc" },
    include: {
      createdBy: { select: { name: true } },
      _count: {
        select: {
          attendances: true,
          cashTransactions: true,
        },
      },
    },
  });

  return NextResponse.json({ activities });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createActivitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const parsedDate = new Date(parsed.data.date);
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: "Format tanggal tidak valid" }, { status: 400 });
    }

    const activity = await prisma.activity.create({
      data: {
        name: parsed.data.name,
        date: parsedDate,
        notes: parsed.data.notes || null,
        createdById: user.id,
      },
    });

    return NextResponse.json({ activity }, { status: 201 });
  } catch (error) {
    console.error("Create activity error:", error);
    return NextResponse.json(
      { error: "Gagal membuat kegiatan." },
      { status: 500 }
    );
  }
}
