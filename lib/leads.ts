import type { ServiceId, VehicleClass } from "./catalog";

export const leadStatuses = ["Новая", "В работе", "Перезвонил", "Отказ"] as const;
export type LeadStatus = typeof leadStatuses[number];

export type BookingRequest = {
  name: string;
  phone: string;
  carModel: string;
  carClass: VehicleClass;
  services: ServiceId[];
};

export type BookingConfirmation = { id: number; totalPrice: number };

export type LeadSummary = BookingRequest & BookingConfirmation & {
  status: LeadStatus;
  createdAt: number;
};

export function isLeadStatus(value: unknown): value is LeadStatus {
  return leadStatuses.some((status) => status === value);
}
