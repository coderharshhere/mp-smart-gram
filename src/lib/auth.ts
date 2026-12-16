import { cookies, headers } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionToken, type SessionPayload } from "./authCrypto";

export * from "./authCrypto";

export async function getCurrentSession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (cookieToken) {
      const parsed = verifySessionToken(cookieToken);
      if (parsed) return parsed;
    }

    const headerStore = await headers();
    const authHeader = headerStore.get("authorization") || "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const bearerToken = authHeader.slice(7).trim();
      return verifySessionToken(bearerToken);
    }
    return null;
  } catch {
    return null;
  }
}
