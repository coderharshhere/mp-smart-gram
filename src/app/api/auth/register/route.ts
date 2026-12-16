import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { checkRateLimit, getClientIp, sanitizeText } from "@/lib/security";
import { getUserProfileWithVillage } from "@/lib/userProfile";

const RegisterSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Valid 10-digit Indian mobile required").optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).max(200),
  preferredDistrictLgd: z.number().int().positive().nullable().optional(),
  preferredTehsilLgd: z.number().int().positive().nullable().optional(),
  preferredBlockLgd: z.number().int().positive().nullable().optional(),
  preferredGpLgd: z.number().int().positive().nullable().optional(),
  preferredVillageLgd: z.number().int().positive().nullable().optional(),
  consentAccepted: z.literal(true, { errorMap: () => ({ message: "Privacy consent is required." }) }),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`reg:${ip}`, 10, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many attempts" }, { status: 429 });

  try {
    const body = RegisterSchema.parse(await req.json());
    if (!body.phone && !body.email) {
      return NextResponse.json({ error: "Provide at least mobile number or email." }, { status: 400 });
    }
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO users (
          full_name, phone, email, password_hash, role,
          preferred_district_lgd, preferred_tehsil_lgd, preferred_block_lgd,
          preferred_gp_lgd, preferred_village_lgd, consent_accepted
        ) VALUES (?, ?, ?, ?, 'user', ?, ?, ?, ?, ?, 1)`
      )
      .run(
        sanitizeText(body.fullName, 120),
        body.phone ?? null,
        body.email ? body.email.toLowerCase().trim() : null,
        hashPassword(body.password),
        body.preferredDistrictLgd ?? null,
        body.preferredTehsilLgd ?? null,
        body.preferredBlockLgd ?? null,
        body.preferredGpLgd ?? null,
        body.preferredVillageLgd ?? null
      );

    const userId = Number(info.lastInsertRowid);
    const token = signSessionToken({
      userId,
      fullName: sanitizeText(body.fullName, 120),
      role: "user",
      preferredVillageLgd: body.preferredVillageLgd ?? null,
    });

    logAudit(userId, "user_registered", "user", String(userId), "Public registration with location", ip);
    const profile = getUserProfileWithVillage(userId);

    const res = NextResponse.json(
      {
        ok: true,
        token,
        user: profile?.user ?? { id: userId, fullName: body.fullName, role: "user" },
        preferredVillage: profile?.preferredVillage ?? null,
        needsLocationSetup: profile?.needsLocationSetup ?? true,
      },
      { status: 201 }
    );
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
