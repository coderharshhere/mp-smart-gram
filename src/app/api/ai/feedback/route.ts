import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { sanitizeText } from "@/lib/security";

const FeedbackSchema = z.object({
  interactionId: z.number().int().positive(),
  rating: z.union([z.literal(1), z.literal(-1)]),
  feedbackNote: z.string().max(400).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = FeedbackSchema.parse(await req.json());
    const db = getDb();
    db.prepare(`UPDATE ai_interactions SET rating = ?, feedback_note = ? WHERE id = ?`).run(
      body.rating,
      sanitizeText(body.feedbackNote || "", 400),
      body.interactionId
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
