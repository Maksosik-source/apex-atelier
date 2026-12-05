"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, X } from "lucide-react";

const projects = [
  { image: "/media/porsche-workshop.webp", width: 1440, height: 960, position: "56% 62%", title: "Керамическая защита", car: "Porsche 911 GT3 RS", description: "Подготовка кузова, коррекция лакокрасочного покрытия и нанесение керамики в три слоя." },
  { image: "/media/interior-workshop.webp", width: 1200, height: 900, position: "44% 55%", title: "Детейлинг салона", car: "Porsche 911 Turbo S", description: "Глубокая очистка кожи, обработка швов и деликатная защита отделки салона." },
  { image: "/media/film-workshop.webp", width: 1200, height: 900, position: "58% 56%", title: "Защита кузова плёнкой", car: "Полиуретановая оклейка", description: "Прозрачная полиуретановая плёнка на капоте, оптике и других участках, подверженных сколам." },
];

export function Gallery() {
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const project = projects[active];

  return (
    <>
      <div className="gallery-grid">
        {projects.map(({ title, image, car, position }, index) => (
          <button key={image} type="button" className="project-card rounded-3xl" data-project data-reveal aria-haspopup="dialog" onClick={(event) => {
            setActive(index);
            opener.current = event.currentTarget;
            dialog.current?.showModal();
          }}>
            <Image unoptimized src={image} alt="" fill style={{ objectPosition: position }} sizes={index === 0 ? "(max-width: 760px) 100vw, 50vw" : "(max-width: 760px) 50vw, 25vw"} />
            <span className="project-caption"><span><strong>{title}</strong><small>{car}</small></span><span className="project-arrow"><ArrowUpRight size={20} /></span></span>
          </button>
        ))}
      </div>
      <dialog ref={dialog} className="project-dialog" aria-labelledby="project-title" data-lenis-prevent onClose={() => opener.current?.focus({ preventScroll: true })} onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
        <article className="dialog-inner">
          <button type="button" className="dialog-close" aria-label="Закрыть проект" onClick={() => dialog.current?.close()}><X size={23} /></button>
          <Image unoptimized src={project.image} alt={project.car} width={project.width} height={project.height} />
          <div className="dialog-copy"><p className="eyebrow">{project.car}</p><h3 id="project-title">{project.title}</h3><p>{project.description}</p></div>
        </article>
      </dialog>
    </>
  );
}
