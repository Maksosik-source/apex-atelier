import { ArrowDown, ArrowRight, ArrowUpRight, MapPin, Star } from "lucide-react";
import { Navigation } from "./navigation";
import { BookingLink } from "./booking-modal";
import { HeroPorsche } from "./showroom/hero-porsche";

const mapsSearch = "https://yandex.ru/maps/?text=APEX%20ATELIER%20детейлинг";

export function Brand() {
  return <><span className="brand-mark" aria-hidden="true" /> <span>APEX<span className="brand-space"> ATELIER</span></span></>;
}

const facts = [
  ["5 лет", "Гарантия"],
  ["1 400+", "Авто в портфолио"],
  ["5.0", "Рейтинг Яндекс Карт"],
  ["24/7", "Охраняемый бокс"],
];

export function Hero() {
  return (
    <div className="opening" id="top">
      <header className="site-header opening-frame">
        <a href="#top" className="brand" aria-label="APEX ATELIER, в начало"><Brand /></a>
        <Navigation />
        <BookingLink className="button button-dark header-action">Записаться</BookingLink>
      </header>
      <section className="hero opening-frame" aria-labelledby="hero-title">
        <h1 id="hero-title" className="hero-title"><span>APEX</span>{" "}<span>ATELIER</span></h1>
        <div className="hero-intro">
          <p>Безупречная защита.<br />Инженерная точность.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#calculator" data-magnetic>Рассчитать стоимость <ArrowUpRight size={16} /></a>
            <a className="button button-dark" href="#prices" data-magnetic>Услуги и цены <ArrowDown size={15} /></a>
          </div>
        </div>
        <HeroPorsche />
        <dl className="hero-facts">
          {facts.map(([value, label]) => (
            <div key={label}><dt>{value}</dt><dd>{label}</dd></div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export function SectionHeading({ id, label, title, description }: { id: string; label?: string; title: string; description?: string }) {
  return (
    <div className="section-heading">
      <div>{label && <p className="eyebrow">{label}</p>}<h2 id={id}>{title}</h2></div>
      {description && <p className="section-description">{description}</p>}
    </div>
  );
}

const demoReviews = [
  { name: "Алексей К.", car: "Porsche 911", quote: "Оклеили переднюю часть кузова. Края плёнки почти невозможно найти, даже если знаешь, куда смотреть." },
  { name: "Дмитрий С.", car: "BMW M4", quote: "После полировки вернулась глубина цвета. При приёмке показали кузов под разным светом и объяснили, как за ним ухаживать." },
  { name: "Елена М.", car: "Range Rover Sport", quote: "Салон стал чистым до мелочей, без резкого запаха химии. Машину забрала ровно в оговорённое время." },
];

export function Reviews() {
  return (
    <section className="section reviews" id="reviews" aria-labelledby="reviews-title">
      <div className="frame">
        <SectionHeading id="reviews-title" label="Яндекс Карты" title="Отзывы клиентов" description="Демонстрационные отзывы для макета сайта." />
        <div className="review-grid">
          {demoReviews.map((review) => (
            <figure className="review-card" key={review.name}>
              <span className="review-stars" aria-label="5 из 5">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={16} fill="currentColor" />)}</span>
              <blockquote>«{review.quote}»</blockquote>
              <figcaption><strong>{review.name}</strong><span>{review.car}</span></figcaption>
            </figure>
          ))}
        </div>
        <a className="text-link" href={mapsSearch} target="_blank" rel="noreferrer">Поиск на Яндекс Картах <ArrowUpRight size={17} /></a>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="footer" id="contacts">
      <div className="frame">
        <div className="footer-main">
          <div>
            <p className="eyebrow">Контакты</p>
            <h2>Обсудим ваш<br />автомобиль.</h2>
            <BookingLink className="button button-primary">Записаться в ателье</BookingLink>
          </div>
          <div className="footer-contact">
            <MapPin size={22} />
            <div>
              <h3>Визит в ателье</h3>
              <p>Оставьте заявку, чтобы согласовать работы и время визита.</p>
              <a className="footer-map" href={mapsSearch} target="_blank" rel="noreferrer">Поиск на Яндекс Картах <ArrowUpRight size={15} /></a>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <a href="#top" className="brand" aria-label="APEX ATELIER, в начало"><Brand /></a>
          <span>Детейлинг и тюнинг</span>
          <a className="back-top" href="#top">Наверх <ArrowRight size={16} /></a>
        </div>
        <div className="footer-credits">
          <p>3D-модель: <a href="https://sketchfab.com/3d-models/porsche-911-with-interior-877b1bc1739f4a2bb65d62fd7ffd9f75">n.brizitskaya</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Адаптирована</p>
          <p>Фото в блоке «До и после»: <a href="https://commons.wikimedia.org/wiki/File:2023_Porsche_911_992_GT3_RS.jpg" target="_blank" rel="noreferrer">Calreyn88</a>
            {" · "}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
            {" · Кадр обрезан. Состояние «До» смоделировано."}
          </p>
        </div>
      </div>
    </footer>
  );
}
