import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeCropAssistance } from "@/lib/ai/cropDisease";
import { checkRateLimit, getClientIp, sanitizeText } from "@/lib/security";

const CropSchema = z.object({
  cropName: z.string().max(120).optional(),
  symptomsText: z.string().max(2000).default(""),
  imageBase64: z.string().max(4_500_000).nullable().optional(),
  imageMimeType: z.string().max(60).nullable().optional(),
});

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`crop:${getClientIp(req)}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  try {
    const body = CropSchema.parse(await req.json());
    if (!body.symptomsText.trim() && !body.imageBase64) {
      return NextResponse.json({ error: "Please provide crop symptoms or upload a photograph." }, { status: 400 });
    }
    const result = await analyzeCropAssistance({
      cropName: sanitizeText(body.cropName || "", 120),
      symptomsText: sanitizeText(body.symptomsText, 2000),
      imageBase64: body.imageBase64,
      imageMimeType: body.imageMimeType,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
