import "server-only";

import { HttpsProxyAgent } from "https-proxy-agent";
import { Api, Bot, GrammyError, InlineKeyboard } from "grammy";
import type { MessageEntity } from "grammy/types";
import { calculateQuote, money, services, vehicleClasses } from "../catalog";
import type { BookingRequest, LeadStatus } from "../leads";
import {
  getLead, pendingTelegramLeads, recordTelegramMessage, updateLeadStatus, type StoredLead,
} from "./database";

const actions = {
  work: { label: "✅ Взять в работу", status: "В работе" },
  called: { label: "📞 Перезвонил", status: "Перезвонил" },
  rejected: { label: "❌ Отказ", status: "Отказ" },
} as const satisfies Record<string, { label: string; status: LeadStatus }>;

type TelegramRuntime = {
  api: Api;
  chatId: number;
  sending: Map<number, Promise<void>>;
  retryAfter: number;
};

const worker = globalThis as typeof globalThis & {
  apexTelegram?: TelegramRuntime | null;
};

function messageFor(lead: StoredLead) {
  const carClass = vehicleClasses.find(({ id }) => id === lead.carClass)!.label;
  const selected = lead.services.map((id) => services[id].label).join(", ");
  const title = `Новая заявка #${lead.id} — APEX ATELIER`;
  const header = `🔥 ${title}\n👤 Клиент: ${lead.name}\n📞 Телефон: `;
  const body = `${header}${lead.phone}\n🚘 Авто: ${lead.carModel} (${carClass})\n🛠 Услуги: ${selected}\n💰 Сумма: ${money(lead.totalPrice)}\n📊 Статус: `;
  const entities: MessageEntity[] = [
    { type: "bold", offset: "🔥 ".length, length: title.length },
    { type: "phone_number", offset: header.length, length: lead.phone.length },
    { type: "bold", offset: body.length, length: lead.status.length },
  ];
  const keyboard = new InlineKeyboard();
  for (const [code, action] of Object.entries(actions)) {
    keyboard.text(action.label, `lead:${lead.id}:${code}`).row();
  }
  return { text: body + lead.status, options: { entities, reply_markup: keyboard } };
}

async function deliver(runtime: TelegramRuntime, id: number) {
  if (Date.now() < runtime.retryAfter) return;
  const lead = getLead(id);
  if (!lead) return;
  const { text, options } = messageFor(lead);

  try {
    if (lead.telegramMessageId === null) {
      const sent = await runtime.api.sendMessage(runtime.chatId, text, options);
      recordTelegramMessage(id, runtime.chatId, sent.message_id, lead.status);
    } else if (lead.telegramChatId === runtime.chatId && lead.telegramStatus !== lead.status) {
      try {
        await runtime.api.editMessageText(runtime.chatId, lead.telegramMessageId, text, options);
      } catch (error) {
        if (!(error instanceof GrammyError && error.error_code === 400
          && error.description.includes("message is not modified"))) throw error;
      }
      recordTelegramMessage(id, runtime.chatId, lead.telegramMessageId, lead.status);
    }
  } catch (error) {
    if (error instanceof GrammyError && error.parameters.retry_after) {
      runtime.retryAfter = Date.now() + error.parameters.retry_after * 1000;
    }
    const code = error instanceof GrammyError ? ` (код ${error.error_code})` : "";
    console.warn(`[Telegram] Не удалось синхронизировать заявку №${id}${code}.`);
  }
}

export function syncTelegramLead(id: number): Promise<void> {
  const runtime = worker.apexTelegram;
  if (!runtime) return Promise.resolve();
  const pending = runtime.sending.get(id);
  if (pending) return pending;
  const task = deliver(runtime, id).catch(() => {
    console.warn(`[Telegram] Не удалось прочитать заявку №${id} для синхронизации.`);
  }).finally(() => {
    runtime.sending.delete(id);
  });
  runtime.sending.set(id, task);
  return task;
}

/** Sends a notification from validated booking data without reading or writing SQLite. */
export async function sendDirectTelegramLead(leadData: BookingRequest): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const adminId = process.env.TELEGRAM_ADMIN_ID?.trim();
  const chatId = Number(adminId);
  if (!token || !adminId || !/^[1-9][0-9]*$/.test(adminId) || !Number.isSafeInteger(chatId)) return;

  const proxyUrl = process.env.TELEGRAM_PROXY_URL?.trim();
  const clientOptions = {
    timeoutSeconds: 5,
    ...(proxyUrl ? { baseFetchConfig: { agent: new HttpsProxyAgent(proxyUrl) } } : {}),
  };
  const quote = calculateQuote(leadData.carClass, leadData.services);
  const carClass = vehicleClasses.find(({ id }) => id === leadData.carClass)!.label;
  const selected = leadData.services.map((id) => services[id].label).join(", ");
  const title = "Новая заявка — APEX ATELIER";
  const header = `🔥 ${title}\n👤 Клиент: ${leadData.name}\n📞 Телефон: `;
  const body = `${header}${leadData.phone}\n🚘 Авто: ${leadData.carModel} (${carClass})\n🛠 Услуги: ${selected}\n💰 Сумма: ${money(quote.price)}`;
  const entities: MessageEntity[] = [
    { type: "bold", offset: "🔥 ".length, length: title.length },
    { type: "phone_number", offset: header.length, length: leadData.phone.length },
  ];
  try {
    await new Api(token, clientOptions).sendMessage(chatId, body, { entities });
  } catch (error) {
    const code = error instanceof GrammyError ? ` (код ${error.error_code})` : "";
    console.warn(`[Telegram] Не удалось отправить заявку напрямую${code}.`);
  }
}

async function drain(runtime: TelegramRuntime) {
  if (Date.now() < runtime.retryAfter) return;
  try {
    for (const { id } of pendingTelegramLeads(runtime.chatId)) {
      await syncTelegramLead(id);
    }
  } catch {
    console.warn("[Telegram] Не удалось прочитать очередь уведомлений.");
  }
}

export function startTelegram() {
  if (worker.apexTelegram !== undefined) return;
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const adminId = process.env.TELEGRAM_ADMIN_ID?.trim();
  const chatId = Number(adminId);
  if (!token || !adminId || !/^[1-9][0-9]*$/.test(adminId) || !Number.isSafeInteger(chatId)) {
    worker.apexTelegram = null;
    if (token || adminId) console.warn("[Telegram] Проверьте токен и числовой ID администратора.");
    return;
  }

  const proxyUrl = process.env.TELEGRAM_PROXY_URL?.trim();
  const clientOptions = {
    timeoutSeconds: 40,
    ...(proxyUrl ? { baseFetchConfig: { agent: new HttpsProxyAgent(proxyUrl) } } : {}),
  };
  const bot = new Bot(token, { client: clientOptions });
  const runtime: TelegramRuntime = {
    api: new Api(token, { ...clientOptions, timeoutSeconds: 5 }),
    chatId,
    sending: new Map(),
    retryAfter: 0,
  };
  worker.apexTelegram = runtime;
  if (proxyUrl) console.info("[Telegram] Для Bot API настроен HTTPS-прокси.");

  bot.command("start", async (ctx) => {
    if (ctx.chat.id === chatId && ctx.from?.id === chatId) {
      await ctx.reply("Бот APEX ATELIER подключён. Здесь будут появляться новые заявки.");
    }
  });

  bot.callbackQuery(/^lead:([1-9][0-9]*):(work|called|rejected)$/, async (ctx) => {
    if (ctx.from.id !== chatId || ctx.chat?.id !== chatId) {
      await ctx.answerCallbackQuery({ text: "Доступ к заявкам ограничен.", show_alert: true });
      return;
    }
    const id = Number(ctx.match[1]);
    const lead = getLead(id);
    if (!lead || lead.telegramChatId !== chatId
      || lead.telegramMessageId !== ctx.callbackQuery.message?.message_id) {
      await ctx.answerCallbackQuery({ text: "Заявка недоступна.", show_alert: true });
      return;
    }
    const { status } = actions[ctx.match[2] as keyof typeof actions];
    if (!updateLeadStatus(id, status)) {
      await ctx.answerCallbackQuery({ text: "Заявка недоступна.", show_alert: true });
      return;
    }
    const sync = syncTelegramLead(id);
    await ctx.answerCallbackQuery({ text: `Статус обновлён — ${status}.` });
    await sync;
  });

  bot.catch(async ({ ctx }) => {
    console.warn("[Telegram] Не удалось обработать обновление.");
    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({ text: "Не удалось обработать действие. Попробуйте ещё раз." }).catch(() => {});
    }
  });

  let draining = false;
  function processQueue() {
    if (draining) return;
    draining = true;
    void drain(runtime).finally(() => { draining = false; });
  }

  const timer = setInterval(processQueue, 20_000);
  timer.unref();
  processQueue();
  void bot.start({
    allowed_updates: ["message", "callback_query"],
    onStart: () => { console.info("[Telegram] Бот принимает обновления."); },
  }).catch((error: unknown) => {
    const code = error instanceof GrammyError ? ` (код ${error.error_code})` : "";
    console.error(`[Telegram] Опрос остановлен${code}. Проверьте настройки и перезапустите сервер.`);
  });

  function stop() {
    clearInterval(timer);
    if (bot.isRunning()) void bot.stop().catch(() => {});
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
