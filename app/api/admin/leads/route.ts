import { NextResponse, type NextRequest } from "next/server";
import { listLeads } from "../../../../lib/server/database";
import { sessionCookie, validSession } from "../../../../lib/server/session";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  if (!validSession(request.cookies.get(sessionCookie)?.value)) {
    return NextResponse.json({ error: "Войдите в CRM, чтобы продолжить." }, { status: 401 });
  }
  try {
    return NextResponse.json({ leads: listLeads() }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Не удалось загрузить заявки." }, { status: 500 });
  }
}
