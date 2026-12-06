import "server-only";

import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { calculateQuote, type ServiceId, type VehicleClass } from "../catalog";
import { type BookingRequest, type LeadStatus, type LeadSummary } from "../leads";

export type StoredLead = LeadSummary & {
  requestKey: string | null;
  telegramChatId: number | null;
  telegramMessageId: number | null;
  telegramStatus: LeadStatus | null;
};

type LeadRow = {
  id: number;
  name: string;
  phone: string;
  car_model: string;
  car_class: VehicleClass;
  services: string;
  total_price: number;
  status: LeadStatus;
  created_at: number;
  request_key: string | null;
  telegram_chat_id: number | null;
  telegram_message_id: number | null;
  telegram_status: LeadStatus | null;
};

const workers = globalThis as typeof globalThis & { apexDatabase?: DatabaseSync };

function mapLead(row: LeadRow): StoredLead {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    carModel: row.car_model,
    carClass: row.car_class,
    services: JSON.parse(row.services) as ServiceId[],
    totalPrice: row.total_price,
    status: row.status,
    createdAt: row.created_at,
    requestKey: row.request_key,
    telegramChatId: row.telegram_chat_id,
    telegramMessageId: row.telegram_message_id,
    telegramStatus: row.telegram_status,
  };
}

function openDatabase() {
  let filename = process.env.VERCEL
    ? "/tmp/apex.sqlite"
    : process.env.APEX_DATABASE_PATH || resolve(process.cwd(), "data", "apex.sqlite");
  if (filename !== ":memory:") {
    try {
      mkdirSync(dirname(filename), { recursive: true });
    } catch (error) {
      if (!process.env.VERCEL && (error as NodeJS.ErrnoException).code === "EROFS") {
        filename = "/tmp/apex.sqlite";
        try {
          mkdirSync(dirname(filename), { recursive: true });
        } catch {
          filename = ":memory:";
        }
      } else {
        throw error;
      }
    }
  }
  let connection: DatabaseSync;
  try {
    connection = new DatabaseSync(filename, { timeout: 5000 });
  } catch (error) {
    if (filename !== "/tmp/apex.sqlite") throw error;
    connection = new DatabaseSync(":memory:", { timeout: 5000 });
  }
  connection.exec("PRAGMA journal_mode = WAL");
  if (Number(connection.prepare("PRAGMA user_version").get()?.user_version ?? 0) === 0) {
    connection.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        car_model TEXT NOT NULL,
        car_class TEXT NOT NULL,
        services TEXT NOT NULL CHECK (json_valid(services)),
        total_price INTEGER NOT NULL CHECK (total_price >= 0),
        status TEXT NOT NULL DEFAULT 'Новая' CHECK (status IN ('Новая', 'В работе', 'Перезвонил', 'Отказ')),
        created_at INTEGER NOT NULL,
        request_key TEXT UNIQUE,
        telegram_chat_id INTEGER,
        telegram_message_id INTEGER,
        telegram_status TEXT
      );
      PRAGMA user_version = 1;
      COMMIT;
    `);
  }
  return connection;
}

function db() {
  return workers.apexDatabase ??= openDatabase();
}

export function initializeDatabase() {
  db();
}

export function insertLead(request: BookingRequest, requestKey: string | null) {
  const connection = db();
  const totalPrice = calculateQuote(request.carClass, request.services).price;
  const result = connection.prepare(`
    INSERT INTO leads (name, phone, car_model, car_class, services, total_price, request_key, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(request_key) DO NOTHING
  `).run(request.name, request.phone, request.carModel, request.carClass,
    JSON.stringify(request.services), totalPrice, requestKey, Date.now());
  if (result.changes > 0) {
    const lead = getLead(Number(result.lastInsertRowid));
    if (lead) return { lead, created: true };
  }
  if (!requestKey) throw new Error("Не удалось записать заявку.");
  const existingRow = connection.prepare("SELECT * FROM leads WHERE request_key = ?").get(requestKey) as LeadRow | undefined;
  if (!existingRow) return null;
  const existing = mapLead(existingRow);
  if (existing.name !== request.name || existing.phone !== request.phone
    || existing.carModel !== request.carModel || existing.carClass !== request.carClass
    || existing.services.join(",") !== request.services.join(",")) return null;
  return { lead: existing, created: false };
}

export function getLead(id: number) {
  const row = db().prepare("SELECT * FROM leads WHERE id = ?").get(id) as LeadRow | undefined;
  return row ? mapLead(row) : undefined;
}

export function listLeads(): LeadSummary[] {
  const rows = db().prepare("SELECT id, name, phone, car_model, car_class, services, total_price, status, created_at FROM leads ORDER BY id DESC").all() as LeadRow[];
  return rows.map(mapLead);
}

export function updateLeadStatus(id: number, status: LeadStatus) {
  const result = db().prepare("UPDATE leads SET status = ? WHERE id = ?").run(status, id);
  return result.changes > 0 ? { id, status } : undefined;
}

export function deleteLead(id: number) {
  return db().prepare("DELETE FROM leads WHERE id = ?").run(id).changes > 0;
}

export function pendingTelegramLeads(chatId: number) {
  return db().prepare(`
    SELECT id FROM leads WHERE telegram_message_id IS NULL
      OR (telegram_chat_id = ? AND (telegram_status IS NULL OR telegram_status != status))
    ORDER BY id LIMIT 10
  `).all(chatId) as { id: number }[];
}

export function recordTelegramMessage(id: number, chatId: number, messageId: number, status: LeadStatus) {
  db().prepare("UPDATE leads SET telegram_chat_id = ?, telegram_message_id = ?, telegram_status = ? WHERE id = ?")
    .run(chatId, messageId, status, id);
}
