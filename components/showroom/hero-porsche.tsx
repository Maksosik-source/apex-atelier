"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState, type PointerEvent } from "react";
import { Check, Lightbulb, Plus } from "lucide-react";
import { useQuoteSelection } from "../quote-selection";
import type { ServiceId } from "../../lib/catalog";
import "./showroom.css";

const CarScene = dynamic(() => import("./scene"), { ssr: false });

const offers = [
  { title: "Полиуретан 200 мкм", service: "film" },
  { title: "Локальная покраска и полировка", service: "polish" },
  { title: "Керамика 9H", service: "ceramic" },
  { title: "Шумоизоляция и салон", service: "noise" },
] as const satisfies readonly { title: string; service: ServiceId }[];

export type SceneMotion = {
  explode: number;
  angle: number;
  tiltX: number;
  tiltY: number;
  lights: boolean;
  invalidate?: () => void;
  leaders: (SVGPathElement | null)[];
  dots: (SVGCircleElement | null)[];
  tags: (HTMLButtonElement | null)[];
};

export function HeroPorsche() {
  const motion = useRef<SceneMotion>({
    explode: 0, angle: 0, tiltX: 0, tiltY: 0, lights: false, leaders: [], dots: [], tags: [],
  });
  const drag = useRef<{ id: number; x: number } | null>(null);
  const [explode, setExplode] = useState(0);
  const [lights, setLights] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [dragging, setDragging] = useState(false);
  const quote = useQuoteSelection();
  const fail = useCallback(() => setFailed(true), []);
  const ready = !failed && progress === 100;
  const showOffers = ready && explode > 35;

  function setValue(value: number) {
    setExplode(value);
    motion.current.explode = value / 100;
    motion.current.invalidate?.();
  }

  function rotate(amount: number) {
    motion.current.angle += amount;
    motion.current.invalidate?.();
  }

  function clearTilt() {
    motion.current.tiltX = 0;
    motion.current.tiltY = 0;
    motion.current.invalidate?.();
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (gesture?.id === event.pointerId) {
      rotate((event.clientX - gesture.x) * 0.008);
      gesture.x = event.clientX;
    } else if (event.pointerType === "mouse" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const rect = event.currentTarget.getBoundingClientRect();
      motion.current.tiltX = ((event.clientY - rect.top) / rect.height - 0.5) * 0.07;
      motion.current.tiltY = ((event.clientX - rect.left) / rect.width - 0.5) * 0.12;
      motion.current.invalidate?.();
    }
  }

  function endDrag() {
    drag.current = null;
    setDragging(false);
    clearTilt();
  }

  return (
    <div className="hero-porsche" id="showroom" data-ready={ready} data-offers={showOffers}>
      <div className="hero-stage">
        <div className="hero-scene" data-dragging={dragging}
          role={ready ? "group" : undefined} tabIndex={ready ? 0 : undefined}
          aria-label={ready ? "Модель Porsche 911 Turbo S. Для вращения используйте стрелки влево и вправо." : undefined}
          onKeyDown={(event) => {
            if (!ready || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
            event.preventDefault();
            rotate(event.key === "ArrowLeft" ? -0.23 : 0.23);
          }}
          onPointerDown={(event) => {
            if (!ready || !event.isPrimary || event.button !== 0) return;
            drag.current = { id: event.pointerId, x: event.clientX };
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragging(true);
          }}
          onPointerMove={move} onPointerLeave={clearTilt} onPointerUp={endDrag}
          onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
          {!failed && <CarScene key={attempt} motion={motion} onProgress={setProgress} onFailure={fail} />}
        </div>

        {!ready && <div className="hero-model-load">
          {failed ? <>
            <p role="status">3D-модель не загрузилась</p>
            <button type="button" onClick={() => { setProgress(0); setFailed(false); setAttempt((value) => value + 1); }}>
              Повторить загрузку
            </button>
          </> : <>
            <p>Загружаем 3D-модель <span>{progress}%</span></p>
            <progress aria-label="Загрузка 3D-модели" max={100} value={progress} />
          </>}
        </div>}

        <svg className="hero-leaders" width="100%" height="100%" aria-hidden="true">
          {offers.map(({ service }, index) => <g key={service}>
            <path ref={(node) => { motion.current.leaders[index] = node; }} />
            <circle r="4" ref={(node) => { motion.current.dots[index] = node; }} />
          </g>)}
        </svg>
        <div className="hero-offers" inert={!showOffers} aria-hidden={!showOffers}>
          {offers.map(({ title, service }, index) => {
            const selected = quote?.selected.includes(service) ?? false;
            return <button type="button" className="hero-offer" key={service} data-zone={service}
              ref={(node) => { motion.current.tags[index] = node; }}
              aria-pressed={selected} onClick={() => {
                quote?.toggleServices([service]);
                requestAnimationFrame(() => motion.current.invalidate?.());
              }}>
              <span className="hero-offer-icon" aria-hidden="true">{selected ? <Check size={13} /> : <Plus size={13} />}</span>
              <span><strong>{title}</strong><small>{selected ? "В расчёте" : "В расчёт"}</small></span>
            </button>;
          })}
        </div>
      </div>
      <div className="hero-deck">
        <div className="hero-model-caption">
          <strong>Porsche 911 Turbo S</strong>
          <span>Серебристый металлик</span>
        </div>
        <div className="hero-console">
          <input className="hero-slider" type="range" min="0" max="100" id="porsche-explode"
            value={explode} aria-label="Разбор автомобиля" aria-valuetext={`${explode}%`} disabled={!ready}
            style={{ "--explode-progress": `${explode}%` } as React.CSSProperties}
            onChange={(event) => setValue(event.currentTarget.valueAsNumber)} />
          <button className="hero-lights" type="button" aria-label="Фары" aria-pressed={lights} disabled={!ready} onClick={() => {
            const next = !lights;
            motion.current.lights = next;
            setLights(next);
            motion.current.invalidate?.();
          }}><Lightbulb size={17} aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  );
}
