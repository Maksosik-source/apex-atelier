"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { money, priceCategories } from "../lib/catalog";

export function Prices() {
  const [active, setActive] = useState(0);
  const tabs = useRef<HTMLDivElement>(null);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = priceCategories.length;
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % count; break;
      case "ArrowLeft": next = (index + count - 1) % count; break;
      case "Home": next = 0; break;
      case "End": next = count - 1; break;
      default: return;
    }
    event.preventDefault();
    setActive(next);
    tabs.current?.querySelectorAll("button")[next]?.focus();
  }

  return (
    <>
      <div className="price-tabs" role="tablist" aria-label="Категории услуг" ref={tabs}>
        {priceCategories.map((category, index) => (
          <button key={category.label} type="button" role="tab" id={`price-tab-${index}`} aria-selected={active === index} aria-controls={`price-panel-${index}`} tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={(event) => navigate(event, index)}>{category.label}</button>
        ))}
      </div>
      {priceCategories.map((category, index) => (
        <div key={category.label} role="tabpanel" id={`price-panel-${index}`} aria-labelledby={`price-tab-${index}`} hidden={active !== index} tabIndex={0} className="price-panel">
          {active === index && (
            <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
              <table className="price-table">
                <thead><tr><th scope="col">Услуга</th><th scope="col">Стоимость</th></tr></thead>
                <tbody>{category.rows.map((row) => <tr key={row.label}><th scope="row">{row.label}</th><td>от {money(row.price)}</td></tr>)}</tbody>
              </table>
            </motion.div>
          )}
        </div>
      ))}
      <a href="#calculator" className="text-link">Рассчитать стоимость для моего авто <ArrowUpRight size={17} /></a>
    </>
  );
}
