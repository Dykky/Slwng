import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const itemSchema = z.object({
  memberId: z.string().min(1),
  status: z.enum(["HADIR", "IZIN", "SAKIT", "ALFA"]),
  attendanceNotes: z.string().trim().max(200).optional(),
  payCash: z.boolean().optional(),
  cashAmount: z.number().int().min(0).max(10000000).optional(),
  cashNotes: z.string().trim().max(200).optional(),
});

const batchSchema = z.object({
  items: z.array(itemSchema).min(1, "Tidak ada data presensi yang dikirim"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  try {
    const { id: activityId } = await context.params;
    const activity = await prisma.activity.findUnique({ where: { id: activityId } });
    if (!activity) {
      return NextResponse.json({ error: "Kegiatan tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = batchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input presensi tidak valid" },
        { status: 400 }
      );
    }

    let savedAttendance = 0;
    let savedCash = 0;

    await prisma.$transaction(async (tx) => {
      for (const item of parsed.data.items) {
        await tx.attendance.upsert({
          where: {
            activityId_memberId: {
              activityId,
              memberId: item.memberId,
            },
          },
          update: {
            status: item.status,
            notes: item.attendanceNotes || null,
            recordedById: user.id,
          },
          create: {
            activityId,
            memberId: item.memberId,
            status: item.status,
            notes: item.attendanceNotes || null,
            recordedById: user.id,
          },
        });
        savedAttendance += 1;

        if (item.payCash && item.cashAmount && item.cashAmount > 0) {
          await tx.cashTransaction.create({
            data: {
              memberId: item.memberId,
              activityId,
              amount: item.cashAmount,
              date: activity.date,
              notes: item.cashNotes || `Kas ${activity.name}`,
              recordedById: user.id,
            },
          });
          savedCash += 1;
        }
      }
    });

    return NextResponse.json({
      savedAttendance,
      savedCash,
    });
  } catch (error) {
    console.error("Batch attendance/cash error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan presensi dan kas." },
      { status: 500 }
    );
  }
}
