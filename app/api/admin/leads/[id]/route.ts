import { NextResponse, type NextRequest } from "next/server";
import { isLeadStatus } from "../../../../../lib/leads";
import { deleteLead, updateLeadStatus } from "../../../../../lib/server/database";
import { isSameOrigin, sessionCookie, validSession } from "../../../../../lib/server/session";
import { syncTelegramLead } from "../../../../../lib/server/telegram";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

function checkAccess(request: NextRequest) {
  if (!validSession(request.cookies.get(sessionCookie)?.value)) {
    return NextResponse.json({ error: "Войдите в CRM, чтобы продолжить." }, { status: 401 });
  }
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Запрос отклонён." }, { status: 403 });
}

function leadNotFound() {
  return NextResponse.json({ error: "Заявка не найдена." }, { status: 404 });
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const denied = checkAccess(request);
  if (denied) return denied;
  const id = Number((await params).id);
  const body = await request.json().catch(() => null);
  if (!isLeadStatus(body?.status)) {
    return NextResponse.json({ error: "Выберите статус из списка." }, { status: 400 });
  }
  try {
    const lead = Number.isSafeInteger(id) && id > 0 ? updateLeadStatus(id, body.status) : undefined;
    if (!lead) return leadNotFound();
    void syncTelegramLead(id);
    return NextResponse.json(lead);
  } catch {
    return NextResponse.json({ error: "Не удалось обновить статус заявки." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const denied = checkAccess(request);
  if (denied) return denied;
  const id = Number((await params).id);
  try {
    if (!Number.isSafeInteger(id) || id < 1 || !deleteLead(id)) return leadNotFound();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Не удалось удалить заявку." }, { status: 500 });
  }
}
