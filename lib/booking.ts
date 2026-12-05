import { requestJson } from "./client-json";
import type { BookingConfirmation, BookingRequest } from "./leads";

export function submitBooking(request: BookingRequest, key: string) {
  return requestJson<BookingConfirmation>("/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(request),
  }, "Не удалось принять заявку. Попробуйте ещё раз.");
}

export function phoneDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  if (value.startsWith("+7") || (digits.length === 11 && /^[78]/.test(digits))) {
    return digits.slice(1, 11);
  }
  return digits.slice(0, 10);
}

export function maskedPhone(digits: string) {
  if (!digits) return "";
  const area = digits.slice(0, 3);
  const prefix = digits.slice(3, 6);
  const first = digits.slice(6, 8);
  const last = digits.slice(8, 10);
  return `+7 (${area}${prefix.length > 0 ? ")" : ""}${prefix ? ` ${prefix}` : ""}${first ? `-${first}` : ""}${last ? `-${last}` : ""}`;
}
