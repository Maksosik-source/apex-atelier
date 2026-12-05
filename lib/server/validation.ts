import "server-only";

import { services, vehicleClasses, type ServiceId } from "../catalog";
import type { BookingRequest } from "../leads";

function validText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0
    && value.length <= max && !/[\u0000-\u001f\u007f]/u.test(value);
}

function isService(value: unknown): value is ServiceId {
  return typeof value === "string" && Object.hasOwn(services, value);
}

export function parseBooking(payload: unknown): { data: BookingRequest } | { error: string } {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return { error: "Ожидаются данные заявки." };
  }
  const { name, phone, carModel, carClass, services: selected } = payload as Record<string, unknown>;
  if (!validText(name, 100)) return { error: "Укажите имя, до 100 символов." };
  if (typeof phone !== "string" || !/^\+7[0-9]{10}$/.test(phone)) {
    return { error: "Введите телефон в формате +7 и 10 цифр." };
  }
  if (!validText(carModel, 120)) return { error: "Укажите марку и модель автомобиля, до 120 символов." };
  const vehicle = vehicleClasses.find(({ id }) => id === carClass);
  if (!vehicle) return { error: "Выберите класс автомобиля из списка." };
  if (!Array.isArray(selected) || selected.length === 0 || selected.length > Object.keys(services).length
    || !selected.every(isService) || new Set(selected).size !== selected.length) {
    return { error: "Выберите одну или несколько услуг из списка без повторов." };
  }
  return { data: { name: name.trim(), phone, carModel: carModel.trim(), carClass: vehicle.id, services: [...selected].sort() } };
}
