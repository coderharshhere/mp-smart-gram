import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getUserProfileWithVillage } from "@/lib/userProfile";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ user: null, preferredVillage: null, needsLocationSetup: false });
  }
  const profile = getUserProfileWithVillage(session.userId);
  if (!profile) {
    return NextResponse.json({ user: null, preferredVillage: null, needsLocationSetup: false });
  }
  return NextResponse.json(profile);
}
