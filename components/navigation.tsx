"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";

const links = [
  ["#prices", "Услуги"], ["#work", "Работы"], ["#reviews", "Отзывы"], ["#contacts", "Контакты"],
];

export function Navigation() {
  const [open, setOpen] = useState(false);
  return (
    <div className="navigation" onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
        event.currentTarget.querySelector("button")?.focus();
      }
    }}>
      <button className="menu-toggle" type="button" aria-label={open ? "Закрыть меню" : "Открыть меню"} aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
        {open ? <X size={21} /> : <Menu size={21} />}
      </button>
      <nav className="navigation-links" id="main-nav" aria-label="Основное меню" data-open={open}>
        {links.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
      </nav>
    </div>
  );
}
