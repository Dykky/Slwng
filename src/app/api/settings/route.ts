import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const updateSettingSchema = z.object({
  organizationName: z.string().trim().min(2).max(120).optional(),
  defaultCashAmount: z.number().int().min(0).max(10000000).optional(),
  initialCashBalance: z.number().int().min(0).max(1000000000).optional(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const setting = await prisma.appSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      organizationName: "Gugus Depan Pramuka",
      defaultCashAmount: 2000,
      initialCashBalance: 0,
    },
  });

  return NextResponse.json({ setting });
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = updateSettingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input pengaturan tidak valid" },
        { status: 400 }
      );
    }

    const setting = await prisma.appSetting.upsert({
      where: { id: "default" },
      update: parsed.data,
      create: {
        id: "default",
        organizationName: parsed.data.organizationName || "Gugus Depan Pramuka",
        defaultCashAmount: parsed.data.defaultCashAmount ?? 2000,
        initialCashBalance: parsed.data.initialCashBalance ?? 0,
      },
    });

    return NextResponse.json({ setting });
  } catch (error) {
    console.error("Update setting error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan." },
      { status: 500 }
    );
  }
}
