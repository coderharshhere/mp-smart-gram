import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const DEFAULT_ORIGINS = [
  "https://coderharshhere.github.io",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

function getAllowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  const extra = (process.env.ALLOWED_CORS_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_ORIGINS, ...extra]);
  return allowed.has(origin) ? origin : null;
}

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin");
  const allowedOrigin = getAllowedOrigin(origin);

  if (request.method === "OPTIONS") {
    const preflight = new NextResponse(null, { status: 204 });
    if (allowedOrigin) {
      preflight.headers.set("Access-Control-Allow-Origin", allowedOrigin);
      preflight.headers.set("Access-Control-Allow-Credentials", "true");
      preflight.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      preflight.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
      preflight.headers.set("Vary", "Origin");
    }
    return preflight;
  }

  const response = NextResponse.next();
  if (allowedOrigin) {
    response.headers.set("Access-Control-Allow-Origin", allowedOrigin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Vary", "Origin");
  }
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
