import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE_NAME, signSessionToken, verifyPassword } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/security";
import type { UserRole } from "@/lib/types";
import { getUserProfileWithVillage } from "@/lib/userProfile";

const LoginSchema = z.object({
  identifier: z.string().min(3).max(150),
  password: z.string().min(6).max(200),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many login attempts. Try again shortly." }, { status: 429 });
  }

  try {
    const body = LoginSchema.parse(await req.json());
    const db = getDb();
    const user = db
      .prepare(
        `SELECT id, full_name, email, phone, password_hash, role, preferred_village_lgd, is_active
         FROM users WHERE (LOWER(email) = LOWER(?) OR phone = ?) AND deletion_requested = 0`
      )
      .get(body.identifier.trim(), body.identifier.trim()) as Record<string, unknown> | undefined;

    if (!user || !Number(user.is_active) || !verifyPassword(body.password, String(user.password_hash))) {
      logAudit(null, "login_failed", "user", body.identifier, "Invalid credentials", ip);
      return NextResponse.json({ error: "Invalid email/phone or password." }, { status: 401 });
    }

    const userId = Number(user.id);
    const token = signSessionToken({
      userId,
      fullName: String(user.full_name),
      role: String(user.role) as UserRole,
      preferredVillageLgd: user.preferred_village_lgd ? Number(user.preferred_village_lgd) : null,
    });

    logAudit(userId, "login_success", "user", String(userId), `Role: ${user.role}`, ip);
    const profile = getUserProfileWithVillage(userId);

    const res = NextResponse.json({
      ok: true,
      token,
      user: profile?.user ?? {
        id: userId,
        fullName: String(user.full_name),
        role: String(user.role),
        preferredVillageLgd: user.preferred_village_lgd ?? null,
      },
      preferredVillage: profile?.preferredVillage ?? null,
      needsLocationSetup: profile?.needsLocationSetup ?? true,
    });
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
