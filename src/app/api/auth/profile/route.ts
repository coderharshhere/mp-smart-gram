import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { getUserProfileWithVillage } from "@/lib/userProfile";

const ProfileLocationSchema = z.object({
  preferredDistrictLgd: z.number().int().positive(),
  preferredTehsilLgd: z.number().int().positive().nullable().optional(),
  preferredBlockLgd: z.number().int().positive().nullable().optional(),
  preferredGpLgd: z.number().int().positive().nullable().optional(),
  preferredVillageLgd: z.number().int().positive().nullable().optional(),
});

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  try {
    const body = ProfileLocationSchema.parse(await req.json());
    const db = getDb();
    db.prepare(
      `UPDATE users SET
        preferred_district_lgd = ?,
        preferred_tehsil_lgd = ?,
        preferred_block_lgd = ?,
        preferred_gp_lgd = ?,
        preferred_village_lgd = ?
       WHERE id = ?`
    ).run(
      body.preferredDistrictLgd,
      body.preferredTehsilLgd ?? null,
      body.preferredBlockLgd ?? null,
      body.preferredGpLgd ?? null,
      body.preferredVillageLgd ?? null,
      session.userId
    );

    logAudit(
      session.userId,
      "user_location_updated",
      "user",
      String(session.userId),
      `District:${body.preferredDistrictLgd}, Village:${body.preferredVillageLgd ?? "none"}`,
      getClientIp(req)
    );

    const profile = getUserProfileWithVillage(session.userId);
    const token = signSessionToken({
      userId: session.userId,
      fullName: session.fullName,
      role: session.role,
      preferredVillageLgd: body.preferredVillageLgd ?? null,
    });

    const res = NextResponse.json({ ok: true, token, ...profile });
    const isHttps = req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
