"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { Calculator } from "./calculator";

const BookingContext = createContext<(() => void) | null>(null);

export function BookingModal({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  return (
    <BookingContext.Provider value={() => setOpen(true)}>
      {children}
      <dialog ref={dialog} className="booking-dialog" aria-labelledby="booking-title" data-lenis-prevent
        onClose={() => setOpen(false)} onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
        {open && (
          <div className="booking-dialog-inner">
            <button type="button" className="dialog-close" aria-label="Закрыть запись" onClick={() => dialog.current?.close()}><X size={22} /></button>
            <h2 id="booking-title">Запись в ателье</h2>
            <Calculator inDialog />
          </div>
        )}
      </dialog>
    </BookingContext.Provider>
  );
}

export function BookingLink({ className, children }: { className: string; children: ReactNode }) {
  const open = useContext(BookingContext);
  return (
    <a href="#calculator" className={className} data-magnetic aria-haspopup="dialog" onClick={(event) => {
      if (!open || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      open();
    }}>{children} <ArrowUpRight size={16} /></a>
  );
}
