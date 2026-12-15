import { createHmac, timingSafeEqual } from "node:crypto";

export const LOCAL_ADMIN_COOKIE = "sr_local_admin";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

function secret() {
  return (
    process.env.AUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "speed-repas-local-dev-secret-change-me"
  );
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function createLocalAdminToken() {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const value = String(expiresAt);
  return {
    token: `${value}.${sign(value)}`,
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function verifyLocalAdminToken(token: string | undefined | null) {
  if (!token) return false;
  const [value, signature] = token.split(".");
  if (!value || !signature) return false;
  const expected = sign(value);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  if (!timingSafeEqual(a, b)) return false;
  return Number(value) > Math.floor(Date.now() / 1000);
}

export function localAdminCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    // Le mode local tourne souvent sur http://localhost, même en build de
    // démonstration. Un cookie `secure` n'y serait jamais enregistré.
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_LOCAL_MODE !== "true",
    path: "/",
    maxAge,
  };
}

export function checkLocalAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD || "SpeedRepas!2026";
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
