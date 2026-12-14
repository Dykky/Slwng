import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const activityId = searchParams.get("activityId");

  const activityWhere: {
    id?: string;
    date?: { gte?: Date; lte?: Date };
  } = {};

  if (activityId && activityId !== "ALL") {
    activityWhere.id = activityId;
  } else if (from || to) {
    activityWhere.date = {};
    if (from) activityWhere.date.gte = new Date(`${from}T00:00:00`);
    if (to) activityWhere.date.lte = new Date(`${to}T23:59:59`);
  }

  const [members, attendances, activities] = await Promise.all([
    prisma.member.findMany({
      orderBy: [{ status: "asc" }, { squad: "asc" }, { fullName: "asc" }],
    }),
    prisma.attendance.findMany({
      where: {
        activity: activityWhere,
      },
      select: {
        memberId: true,
        status: true,
      },
    }),
    prisma.activity.findMany({
      orderBy: { date: "desc" },
      select: { id: true, name: true, date: true },
    }),
  ]);

  const statsMap = new Map<
    string,
    { hadir: number; izin: number; sakit: number; alfa: number }
  >();

  for (const att of attendances) {
    const cur = statsMap.get(att.memberId) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
    };
    if (att.status === "HADIR") cur.hadir += 1;
    else if (att.status === "IZIN") cur.izin += 1;
    else if (att.status === "SAKIT") cur.sakit += 1;
    else if (att.status === "ALFA") cur.alfa += 1;
    statsMap.set(att.memberId, cur);
  }

  const rows = members.map((m) => {
    const s = statsMap.get(m.id) || { hadir: 0, izin: 0, sakit: 0, alfa: 0 };
    const total = s.hadir + s.izin + s.sakit + s.alfa;
    const percentage = total > 0 ? Math.round((s.hadir / total) * 100) : 0;
    return {
      memberId: m.id,
      fullName: m.fullName,
      gradeClass: m.gradeClass,
      squad: m.squad,
      status: m.status,
      hadir: s.hadir,
      izin: s.izin,
      sakit: s.sakit,
      alfa: s.alfa,
      total,
      percentage,
    };
  });

  return NextResponse.json({ rows, activities });
}
