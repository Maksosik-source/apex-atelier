"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { ServiceId, VehicleClass } from "../lib/catalog";

const QuoteSelection = createContext<{
  selected: ServiceId[];
  vehicle: VehicleClass;
  setVehicle: (vehicle: VehicleClass) => void;
  toggleServices: (services: readonly ServiceId[]) => void;
} | null>(null);

export function QuoteSelectionProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<ServiceId[]>([]);
  const [vehicle, setVehicle] = useState<VehicleClass>("sedan");
  const value = useMemo(() => ({
    selected,
    vehicle,
    setVehicle,
    toggleServices(ids: readonly ServiceId[]) {
      setSelected((current) => ids.every((id) => current.includes(id))
        ? current.filter((id) => !ids.includes(id))
        : [...new Set([...current, ...ids])]);
    },
  }), [selected, vehicle]);
  return <QuoteSelection.Provider value={value}>{children}</QuoteSelection.Provider>;
}

export function useQuoteSelection() {
  return useContext(QuoteSelection);
}
