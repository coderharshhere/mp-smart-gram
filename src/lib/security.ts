import type { NextRequest } from "next/server";

const rateBucket = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests = 60, windowMs = 60_000): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const existing = rateBucket.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBucket.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  if (existing.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }
  existing.count += 1;
  return { allowed: true, remaining: maxRequests - existing.count };
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "127.0.0.1";
}

export function sanitizeText(value: string, maxLen = 2000): string {
  return (value || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, (c) => (c === "<" ? "&lt;" : "&gt;"))
    .trim()
    .slice(0, maxLen);
}

export function maskPhone(phone: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length < 6) return "******";
  return `${digits.slice(0, 2)}XXXXXX${digits.slice(-2)}`;
}

export function generateTrackingCode(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  return `${prefix}-${datePart}-${rand}`;
}

export function containsSensitiveCredentialAttempt(text: string): boolean {
  const lower = (text || "").toLowerCase();
  return (
    /\b\d{4}\s?\d{4}\s?\d{4}\b/.test(lower) || // Aadhaar pattern
    /(otp|password|pin|cvv|atm|bank\s*password|netbanking)/i.test(lower)
  );
}
