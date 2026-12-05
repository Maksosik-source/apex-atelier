import { NextResponse, type NextRequest } from "next/server";
import { createSession, isSameOrigin, sessionCookie, sessionOptions, validPassword } from "../../../../lib/server/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Запрос отклонён. Откройте страницу входа заново." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!validPassword(body?.password)) {
    return NextResponse.json({ error: "Неверный пароль." }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie, createSession(), sessionOptions(request));
  return response;
}

export function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Запрос отклонён." }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie, "", sessionOptions(request, 0));
  return response;
}
