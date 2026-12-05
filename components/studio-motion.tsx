"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

export function StudioMotion() {
  const cursor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({ autoRaf: false, anchors: { offset: -18 }, lerp: 0.092 });
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((card, index) => {
        gsap.from(card, {
          y: 22, opacity: 0, duration: 0.62, ease: "power2.out", delay: index * 0.09,
          scrollTrigger: { trigger: card, start: "top 95%", once: true },
        });
      });

      return () => {
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    });

    media.add("(pointer: fine)", () => {
      const element = cursor.current;
      if (!element) return;
      const html = document.documentElement;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const follow = { duration: 0.1, ease: "power4.out" };
      gsap.set(element, { force3D: true });
      const moveX = gsap.quickTo(element, "x", follow);
      const moveY = gsap.quickTo(element, "y", follow);

      const updateLayer = () => {
        if (element.matches(":popover-open")) element.hidePopover();
        if (element.dataset.visible === "true" && document.querySelector("dialog:modal")) {
          element.showPopover?.();
        }
      };
      const hide = () => {
        element.dataset.visible = "false";
        html.classList.remove("custom-cursor");
        updateLayer();
      };
      const move = ({ clientX: x, clientY: y, target }: MouseEvent) => {
        const hovered = target instanceof Element ? target.closest("[data-magnetic], [data-project]") : null;
        const firstMove = element.dataset.visible !== "true";
        if (firstMove || reducedMotion.matches) {
          moveX(x, x);
          moveY(y, y);
        } else {
          moveX(x);
          moveY(y);
        }
        element.dataset.mode = hovered?.hasAttribute("data-magnetic") ? "magnet" : hovered ? "project" : "pointer";
        if (firstMove) {
          element.dataset.visible = "true";
          html.classList.add("custom-cursor");
          updateLayer();
        }
      };
      const dialogToggled = (event: Event) => {
        if (event.target instanceof HTMLDialogElement) updateLayer();
      };
      window.addEventListener("mousemove", move, { passive: true });
      document.addEventListener("mouseleave", hide);
      document.addEventListener("toggle", dialogToggled, true);
      window.addEventListener("blur", hide);
      return () => {
        window.removeEventListener("mousemove", move);
        document.removeEventListener("mouseleave", hide);
        document.removeEventListener("toggle", dialogToggled, true);
        window.removeEventListener("blur", hide);
        hide();
      };
    });
    return () => media.revert();
  }, []);

  return <div className="studio-cursor" ref={cursor} aria-hidden="true" popover="manual"><span><b>Смотреть</b></span></div>;
}
