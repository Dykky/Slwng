import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const updateActivitySchema = z.object({
  name: z.string().trim().min(2, "Nama kegiatan minimal 2 karakter").max(150).optional(),
  date: z.string().min(1).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const activity = await prisma.activity.findUnique({
    where: { id },
    include: {
      attendances: {
        include: {
          recordedBy: { select: { name: true } },
        },
      },
      cashTransactions: {
        include: {
          member: { select: { fullName: true, squad: true } },
          recordedBy: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!activity) {
    return NextResponse.json({ error: "Kegiatan tidak ditemukan." }, { status: 404 });
  }

  const [activeMembers, setting] = await Promise.all([
    prisma.member.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ squad: "asc" }, { fullName: "asc" }],
    }),
    prisma.appSetting.findUnique({ where: { id: "default" } }),
  ]);

  return NextResponse.json({
    activity,
    activeMembers,
    defaultCashAmount: setting?.defaultCashAmount ?? 2000,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const existing = await prisma.activity.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Kegiatan tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateActivitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data: { name?: string; date?: Date; notes?: string | null } = {};
    if (parsed.data.name) data.name = parsed.data.name;
    if (parsed.data.date) {
      const d = new Date(parsed.data.date);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Format tanggal tidak valid" }, { status: 400 });
      }
      data.date = d;
    }
    if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;

    const updated = await prisma.activity.update({ where: { id }, data });
    return NextResponse.json({ activity: updated });
  } catch (error) {
    console.error("Update activity error:", error);
    return NextResponse.json({ error: "Gagal memperbarui kegiatan." }, { status: 500 });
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
    await prisma.activity.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete activity error:", error);
    return NextResponse.json({ error: "Gagal menghapus kegiatan." }, { status: 500 });
  }
}
