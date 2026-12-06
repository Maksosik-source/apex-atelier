import { NextResponse } from "next/server";
import { insertLead } from "../../../lib/server/database";
import { sendDirectTelegramLead, syncTelegramLead } from "../../../lib/server/telegram";
import { parseBooking } from "../../../lib/server/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Отправьте данные заявки в формате JSON." }, { status: 415 });
  }
  const key = request.headers.get("idempotency-key");
  if (key !== null && !/^[a-zA-Z0-9_-]{16,80}$/.test(key)) {
    return NextResponse.json({ error: "Некорректный идентификатор отправки." }, { status: 400 });
  }
  const parsed = parseBooking(await request.json().catch(() => null));
  if ("error" in parsed) return NextResponse.json(parsed, { status: 400 });

  try {
    const result = insertLead(parsed.data, key);
    if (!result) {
      return NextResponse.json({ error: "Идентификатор отправки уже использован для другой заявки." }, { status: 409 });
    }
    const { lead, created } = result;
    await syncTelegramLead(lead.id);
    return NextResponse.json({ id: lead.id, totalPrice: lead.totalPrice }, { status: created ? 201 : 200 });
  } catch {
    console.error("[Заявки] Не удалось записать заявку в SQLite.");
    await sendDirectTelegramLead(parsed.data);
    return NextResponse.json({ ok: true }, { status: 200 });
  }
}
