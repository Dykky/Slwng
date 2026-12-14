import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const updateMemberSchema = z.object({
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120).optional(),
  gradeClass: z.string().trim().min(1, "Kelas/Tingkat wajib diisi").max(60).optional(),
  squad: z.string().trim().min(1, "Regu/Sangga wajib diisi").max(60).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const existing = await prisma.member.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Anggota tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const updated = await prisma.member.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ member: updated });
  } catch (error) {
    console.error("Update member error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data anggota." },
      { status: 500 }
    );
  }
}
