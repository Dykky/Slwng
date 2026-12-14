import { NextResponse } from "next/server";
import { z } from "zod";
import { MemberStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const createMemberSchema = z.object({
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120),
  gradeClass: z.string().trim().min(1, "Kelas/Tingkat wajib diisi").max(60),
  squad: z.string().trim().min(1, "Regu/Sangga wajib diisi").max(60),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const search = searchParams.get("q")?.trim();
  const squad = searchParams.get("squad")?.trim();

  const where: {
    status?: MemberStatus;
    squad?: string;
    fullName?: { contains: string };
  } = {};

  if (status === "ACTIVE" || status === "INACTIVE") {
    where.status = status;
  }
  if (squad && squad !== "ALL") {
    where.squad = squad;
  }
  if (search) {
    where.fullName = { contains: search };
  }

  const members = await prisma.member.findMany({
    where,
    orderBy: [{ status: "asc" }, { squad: "asc" }, { fullName: "asc" }],
  });

  return NextResponse.json({ members });
}

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const member = await prisma.member.create({
      data: {
        fullName: parsed.data.fullName,
        gradeClass: parsed.data.gradeClass,
        squad: parsed.data.squad,
        status: parsed.data.status ?? "ACTIVE",
      },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    console.error("Create member error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan anggota." },
      { status: 500 }
    );
  }
}
