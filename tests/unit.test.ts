import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, signSessionToken, verifySessionToken } from "../src/lib/authCrypto.ts";
import { sanitizeText, maskPhone, containsSensitiveCredentialAttempt, generateTrackingCode } from "../src/lib/security.ts";
import { computeDiarySummary } from "../src/lib/diaryCalc.ts";
import { slugify } from "../src/lib/db.ts";

test("Password hashing and PBKDF2 verification", () => {
  const hash = hashPassword("MPKisan@2026");
  assert.equal(verifyPassword("MPKisan@2026", hash), true);
  assert.equal(verifyPassword("WrongPass", hash), false);
});

test("Signed session token verification rejects tampering", () => {
  const token = signSessionToken({ userId: 7, fullName: "Harsh Tiwari", role: "super_admin" });
  const payload = verifySessionToken(token);
  assert.ok(payload);
  assert.equal(payload?.userId, 7);
  assert.equal(payload?.role, "super_admin");
  const tampered = token.slice(0, -3) + "xyz";
  assert.equal(verifySessionToken(tampered), null);
});

test("Security helpers: XSS sanitization, phone masking & sensitive credential guard", () => {
  assert.equal(sanitizeText("<script>alert(1)</script>Hello"), "&lt;script&gt;alert(1)&lt;/script&gt;Hello");
  assert.equal(maskPhone("8435273042"), "84XXXXXX42");
  assert.equal(containsSensitiveCredentialAttempt("Please share my OTP 4321"), true);
  assert.equal(containsSensitiveCredentialAttempt("My Aadhaar 1234 5678 9012"), true);
  assert.equal(containsSensitiveCredentialAttempt("PM-KISAN eKYC form guidance needed"), false);
  assert.match(generateTrackingCode("HH"), /^HH-\d{6}-[A-Z0-9]{5}$/);
});

test("Farmer Digital Diary automatic P&L calculation", () => {
  const result = computeDiarySummary([
    {
      irrigation_cost: 1500,
      fertilizer_cost: 3500,
      seed_cost: 2000,
      labor_cost: 3000,
      machinery_cost: 2000,
      other_cost: 0,
      harvest_quintals: 20,
      selling_price_per_quintal: 2500,
      total_revenue: 0,
    },
  ]);
  assert.equal(result.summary.totalExpense, 12000);
  assert.equal(result.summary.totalRevenue, 50000);
  assert.equal(result.summary.netProfit, 38000);
});

test("URL slug generation for MP hierarchy", () => {
  assert.equal(slugify("Gram Panchayat Rampur & Kala"), "gram-panchayat-rampur-and-kala");
});
