import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "pramuka_session";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: Role;
}

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || "pramuka-dev-secret-ubah-di-produksi-minimal-32-karakter";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "OWNER" && payload.role !== "ADMIN")
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role as Role,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) return null;
  return user;
}

export async function requireApiAuth() {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: Response.json(
        { error: "Sesi tidak valid atau telah berakhir. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireApiOwner() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return { user: null, errorResponse };

  if (user.role !== "OWNER") {
    return {
      user: null,
      errorResponse: Response.json(
        { error: "Akses ditolak. Fitur ini khusus Owner." },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}
