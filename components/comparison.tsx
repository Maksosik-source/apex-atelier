"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronsLeftRight } from "lucide-react";

export function Comparison() {
  const [split, setSplit] = useState(50);
  return (
    <>
      <div className="comparison rounded-3xl" style={{ "--split": `${split}%` } as React.CSSProperties}>
        <Image unoptimized src="/media/porsche-911-after.webp" alt="Чистый кузов Porsche 911 GT3 RS" fill sizes="(max-width: 760px) 100vw, 90vw" draggable={false} />
        <Image unoptimized src="/media/porsche-911-before.webp" alt="Тот же кузов с имитацией следов мойки на лаке" fill sizes="(max-width: 760px) 100vw, 90vw" className="comparison-before" draggable={false} />
        <span className="comparison-label compare-left" aria-hidden="true">До</span>
        <span className="comparison-label compare-right" aria-hidden="true">После</span>
        <span className="comparison-divider" aria-hidden="true"><span><ChevronsLeftRight size={23} /></span></span>
        <input type="range" min="0" max="100" value={split} onChange={(event) => setSplit(event.target.valueAsNumber)} aria-label="Сравнение до и после" aria-valuetext={`${split}% до полировки`} />
      </div>
      <p className="comparison-note"><ChevronsLeftRight size={16} /> Перемещайте ползунок, чтобы сравнить результат</p>
    </>
  );
}
