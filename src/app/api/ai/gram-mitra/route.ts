import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runGramMitra } from "@/lib/ai/gramMitra";
import { checkRateLimit, getClientIp, sanitizeText } from "@/lib/security";

const QuerySchema = z.object({
  query: z.string().min(2).max(1000),
  villageLgdCode: z.number().int().positive().nullable().optional(),
  language: z.enum(["hi", "en", "hinglish"]).default("hi"),
  sessionToken: z.string().max(120).optional(),
});

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`gm:${getClientIp(req)}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  try {
    const body = QuerySchema.parse(await req.json());
    const reply = await runGramMitra({
      query: sanitizeText(body.query, 1000),
      villageLgdCode: body.villageLgdCode,
      language: body.language,
      sessionToken: body.sessionToken,
    });
    return NextResponse.json(reply);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
