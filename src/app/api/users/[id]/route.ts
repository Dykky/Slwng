import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiOwner } from "@/lib/auth";

const updateUserSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100).optional(),
  email: z.string().trim().email("Format email tidak valid").optional(),
  password: z.string().min(8, "Password minimal 8 karakter").optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: currentUser, errorResponse } = await requireApiOwner();
  if (errorResponse || !currentUser) return errorResponse;

  try {
    const { id } = await context.params;
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    if (id === currentUser.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun Anda sendiri saat sedang login." },
        { status: 400 }
      );
    }

    if (target.role === "OWNER" && id !== currentUser.id) {
      return NextResponse.json(
        { error: "Akun Owner lain tidak dapat diubah dari menu ini." },
        { status: 403 }
      );
    }

    const updateData: {
      name?: string;
      email?: string;
      passwordHash?: string;
      isActive?: boolean;
    } = {};

    if (parsed.data.name) updateData.name = parsed.data.name;
    if (parsed.data.email) {
      const normalizedEmail = parsed.data.email.toLowerCase();
      if (normalizedEmail !== target.email) {
        const dup = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (dup) {
          return NextResponse.json(
            { error: "Email sudah digunakan oleh akun lain." },
            { status: 409 }
          );
        }
        updateData.email = normalizedEmail;
      }
    }
    if (parsed.data.password && parsed.data.password.length >= 8) {
      updateData.passwordHash = await bcrypt.hash(parsed.data.password, 12);
    }
    if (typeof parsed.data.isActive === "boolean" && target.role === "ADMIN") {
      updateData.isActive = parsed.data.isActive;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ error: "Gagal memperbarui akun." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: currentUser, errorResponse } = await requireApiOwner();
  if (errorResponse || !currentUser) return errorResponse;

  try {
    const { id } = await context.params;
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }

    if (id === currentUser.id) {
      return NextResponse.json(
        { error: "Anda tidak dapat menghapus akun Anda sendiri saat sedang login." },
        { status: 400 }
      );
    }

    if (target.role === "OWNER") {
      return NextResponse.json(
        { error: "Akun Owner tidak dapat dihapus." },
        { status: 403 }
      );
    }

    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const prismaError = error as { code?: string };
    if (prismaError?.code === "P2003") {
      return NextResponse.json(
        {
          error:
            "Akun Admin ini sudah memiliki riwayat input presensi atau transaksi kas. Nonaktifkan akun saja agar riwayat audit tetap utuh.",
        },
        { status: 400 }
      );
    }
    console.error("Delete user error:", error);
    return NextResponse.json({ error: "Gagal menghapus akun." }, { status: 500 });
  }
}
