import "server-only";

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { and, desc, eq, isNull, ne, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { calculateQuote, type ServiceId, type VehicleClass } from "../catalog";
import { type BookingRequest, type LeadStatus, type LeadSummary } from "../leads";

const leads = sqliteTable("leads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  carModel: text("car_model").notNull(),
  carClass: text("car_class").$type<VehicleClass>().notNull(),
  services: text("services", { mode: "json" }).$type<ServiceId[]>().notNull(),
  totalPrice: integer("total_price").notNull(),
  status: text("status").$type<LeadStatus>().notNull().default("Новая"),
  createdAt: integer("created_at").notNull(),
  requestKey: text("request_key").unique(),
  telegramChatId: integer("telegram_chat_id"),
  telegramMessageId: integer("telegram_message_id"),
  telegramStatus: text("telegram_status").$type<LeadStatus>(),
});

export type StoredLead = typeof leads.$inferSelect;

const workers = globalThis as typeof globalThis & {
  apexDatabase?: ReturnType<typeof openDatabase>;
};

function openDatabase() {
  const filename = process.env.APEX_DATABASE_PATH || resolve(process.cwd(), "data", "apex.sqlite");
  mkdirSync(dirname(filename), { recursive: true });
  const connection = new Database(filename, { timeout: 5000 });
  connection.pragma("journal_mode = WAL");
  connection.transaction(() => {
    if (connection.pragma("user_version", { simple: true }) !== 0) return;
    connection.exec(`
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
    `);
  }).immediate();
  return drizzle(connection);
}

function db() {
  return workers.apexDatabase ??= openDatabase();
}

export function initializeDatabase() {
  db();
}

export function insertLead(request: BookingRequest, requestKey: string | null) {
  const totalPrice = calculateQuote(request.carClass, request.services).price;
  const lead = db().insert(leads)
    .values({ ...request, totalPrice, requestKey, createdAt: Date.now() })
    .onConflictDoNothing({ target: leads.requestKey }).returning().get();
  if (lead) return { lead, created: true };
  if (!requestKey) throw new Error("Не удалось записать заявку.");
  const existing = db().select().from(leads).where(eq(leads.requestKey, requestKey)).get();
  if (!existing || existing.name !== request.name || existing.phone !== request.phone
    || existing.carModel !== request.carModel || existing.carClass !== request.carClass
    || existing.services.join(",") !== request.services.join(",")) return null;
  return { lead: existing, created: false };
}

export function getLead(id: number) {
  return db().select().from(leads).where(eq(leads.id, id)).get();
}

export function listLeads(): LeadSummary[] {
  return db().select({
    id: leads.id, name: leads.name, phone: leads.phone, carModel: leads.carModel,
    carClass: leads.carClass, services: leads.services, totalPrice: leads.totalPrice,
    status: leads.status, createdAt: leads.createdAt,
  }).from(leads).orderBy(desc(leads.id)).all();
}

export function updateLeadStatus(id: number, status: LeadStatus) {
  return db().update(leads).set({ status }).where(eq(leads.id, id))
    .returning({ id: leads.id, status: leads.status }).get();
}

export function deleteLead(id: number) {
  return db().delete(leads).where(eq(leads.id, id)).run().changes > 0;
}

export function pendingTelegramLeads(chatId: number) {
  return db().select({ id: leads.id }).from(leads).where(or(
    isNull(leads.telegramMessageId),
    and(eq(leads.telegramChatId, chatId), ne(leads.telegramStatus, leads.status)),
  )).orderBy(leads.id).limit(10).all();
}

export function recordTelegramMessage(id: number, chatId: number, messageId: number, status: LeadStatus) {
  db().update(leads).set({
    telegramChatId: chatId, telegramMessageId: messageId, telegramStatus: status,
  }).where(eq(leads.id, id)).run();
}
