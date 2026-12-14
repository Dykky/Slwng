import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const importRowSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  gradeClass: z.string().trim().min(1).max(60),
  squad: z.string().trim().min(1).max(60),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

const importPayloadSchema = z.object({
  rows: z.array(importRowSchema).min(1, "Minimal 1 baris data anggota").max(1000),
});

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = importPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Format baris impor tidak valid. Pastikan Nama Lengkap, Kelas/Tingkat, dan Regu/Sangga terisi.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.member.createMany({
      data: parsed.data.rows.map((r) => ({
        fullName: r.fullName,
        gradeClass: r.gradeClass,
        squad: r.squad,
        status: r.status ?? "ACTIVE",
      })),
    });

    return NextResponse.json({ count: result.count }, { status: 201 });
  } catch (error) {
    console.error("Import members error:", error);
    return NextResponse.json(
      { error: "Gagal mengimpor data anggota." },
      { status: 500 }
    );
  }
}
