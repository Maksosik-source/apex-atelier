"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowUpRight, Car, CarFront, Check, CircleCheck, Clock3, Gauge, Truck, X } from "lucide-react";
import { calculateQuote, money, services, vehicleClasses, type ServiceId, type VehicleClass } from "../lib/catalog";
import { maskedPhone, phoneDigits, submitBooking } from "../lib/booking";
import type { BookingConfirmation, BookingRequest } from "../lib/leads";
import { useQuoteSelection } from "./quote-selection";

const icons = { sedan: Car, crossover: CarFront, suv: Truck, sports: Gauge };
const serviceIds = Object.keys(services) as ServiceId[];

export function Calculator({ inDialog = false }: { inDialog?: boolean }) {
  const sharedQuote = useQuoteSelection();
  const [localVehicle, setLocalVehicle] = useState<VehicleClass>("sedan");
  const [localSelected, setLocalSelected] = useState<ServiceId[]>([]);
  const shared = inDialog ? null : sharedQuote;
  const vehicle = shared?.vehicle ?? localVehicle;
  const setVehicle = shared?.setVehicle ?? setLocalVehicle;
  const selected = shared?.selected ?? localSelected;
  const [phone, setPhone] = useState("");
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const previousRequest = useRef<{ body: string; key: string } | null>(null);
  const quote = calculateQuote(vehicle, selected);

  useEffect(() => {
    if (inDialog || !confirmation) return;
    const timer = window.setTimeout(() => setConfirmation(null), 7000);
    return () => window.clearTimeout(timer);
  }, [confirmation, inDialog]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const car = String(data.get("car") ?? "").trim();
    setError("");
    setConfirmation(null);

    if (!selected.length) {
      setError("Выберите хотя бы одну услугу.");
      form.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus();
      return;
    }
    if (!name || !car) {
      setError("Укажите имя и марку автомобиля.");
      form.querySelector<HTMLInputElement>(`[name="${name ? "car" : "name"}"]`)?.focus();
      return;
    }
    if (phone.length !== 10) {
      setError("Введите телефон полностью.");
      form.querySelector<HTMLInputElement>('[name="phone"]')?.focus();
      return;
    }

    const request: BookingRequest = { name, phone: "+7" + phone, carModel: car, carClass: vehicle, services: [...selected].sort() };
    const body = JSON.stringify(request);
    if (previousRequest.current?.body !== body) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      previousRequest.current = { body, key };
    }

    busy.current = true;
    setPending(true);
    try {
      const result = await submitBooking(request, previousRequest.current.key);
      previousRequest.current = null;
      form.reset();
      setPhone("");
      setConfirmation(result);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Не удалось принять заявку. Попробуйте ещё раз.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <form className="calculator" onSubmit={handleSubmit} noValidate>
        <div className="calculator-fields rounded-3xl">
          <fieldset>
            <legend><span>1</span> Класс автомобиля</legend>
            <div className="vehicle-options">
              {vehicleClasses.map(({ id, label }) => {
                const Icon = icons[id];
                return (
                  <label className="choice" key={id}>
                    <input type="radio" name="class" value={id} checked={vehicle === id} onChange={() => setVehicle(id)} />
                    <span><Icon size={19} strokeWidth={1.55} aria-hidden="true" />{label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend><span>2</span> Услуги</legend>
            <div className="service-options">
              {serviceIds.map((id) => (
                <label className="service-check" key={id}>
                  <input type="checkbox" name="service" value={id} checked={selected.includes(id)} onChange={(event) => {
                    const checked = event.target.checked;
                    if (shared) shared.toggleServices([id]);
                    else setLocalSelected((current) => checked ? [...current, id] : current.filter((service) => service !== id));
                    setError("");
                  }} />
                  <span className="check-icon" aria-hidden="true"><Check size={13} strokeWidth={2.5} /></span>
                  <span>{services[id].label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend><span>3</span> Контактные данные</legend>
            <div className="contact-inputs">
              <label>Имя<input name="name" autoComplete="given-name" placeholder="Ваше имя" required maxLength={100} /></label>
              <label>Телефон<input type="tel" name="phone" inputMode="tel" autoComplete="tel" placeholder="+7 (___) ___-__-__" value={maskedPhone(phone)} required onChange={(event) => {
                setPhone(phoneDigits(event.target.value));
                setError("");
              }} /></label>
              <label>Марка и модель авто<input name="car" placeholder="Например, Porsche 911" required maxLength={120} /></label>
            </div>
          </fieldset>
        </div>
        <div className="calculator-total rounded-3xl">
          <div aria-live="polite" aria-atomic="true">
            <p>Предварительная стоимость</p>
            <output className="quote-price">{money(quote.price)}</output>
            <div className="quote-time"><span><Clock3 size={16} aria-hidden="true" /> Время работ</span><span>{quote.hours} ч</span></div>
          </div>
          <div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary submit-button" data-magnetic disabled={pending} type="submit">
              {pending ? "Принимаем заявку…" : "Зафиксировать цену и записаться"} <ArrowUpRight size={17} />
            </button>
            <p className="quote-note">Итоговую стоимость уточняем после осмотра автомобиля.</p>
          </div>
        </div>
      </form>
      <div aria-live="polite" role="status">
        <AnimatePresence>
          {confirmation && (
            <motion.div className={inDialog ? "toast booking-confirmation" : "toast"} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 15 }}>
              <span className="toast-icon"><CircleCheck size={23} aria-hidden="true" /></span>
              <div><strong>Заявка №{confirmation.id} принята</strong><p>Свяжемся с вами по указанному телефону.</p></div>
              <button type="button" aria-label="Закрыть уведомление" onClick={() => setConfirmation(null)}><X size={18} /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
