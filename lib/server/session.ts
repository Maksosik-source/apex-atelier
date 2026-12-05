import "server-only";

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const sessionCookie = "apex_admin_session";
const lifetime = 8 * 60 * 60;

const digest = (text: string) => createHash("sha256").update(text).digest();
const signature = (payload: string, password: string) => createHmac("sha256", password)
  .update("apex-atelier-admin:" + payload).digest("base64url");

export function validPassword(value: unknown) {
  const password = process.env.ADMIN_PASSWORD;
  return Boolean(password && typeof value === "string" && value.length <= 256
    && timingSafeEqual(digest(value), digest(password)));
}

export function createSession() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("Пароль администратора не настроен.");
  const payload = `${Math.floor(Date.now() / 1000) + lifetime}.${randomBytes(24).toString("base64url")}`;
  return `${payload}.${signature(payload, password)}`;
}

export function validSession(token: string | undefined) {
  const password = process.env.ADMIN_PASSWORD;
  if (!token || !password || token.length > 130) return false;
  const match = /^(\d{10,12}\.[\w-]{32})\.([\w-]{43})$/.exec(token);
  if (!match || Number(match[1].split(".")[0]) <= Math.floor(Date.now() / 1000)) return false;
  return timingSafeEqual(digest(match[2]), digest(signature(match[1], password)));
}

export function sessionOptions(request: NextRequest, maxAge = lifetime) {
  const host = request.headers.get("host") ?? "";
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/i.test(host);
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: request.headers.get("origin")?.startsWith("https://") === true
      || (process.env.NODE_ENV === "production" && !local),
    path: "/",
    maxAge,
  };
}

export function isSameOrigin(request: NextRequest) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  return Boolean(host && (origin === `http://${host}` || origin === `https://${host}`));
}
