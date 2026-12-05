import { Hero, Footer, Reviews, SectionHeading } from "../components/studio";
import { Gallery } from "../components/gallery";
import { Comparison } from "../components/comparison";
import { Calculator } from "../components/calculator";
import { Prices } from "../components/prices";
import { StudioMotion } from "../components/studio-motion";
import { BookingModal } from "../components/booking-modal";
import { QuoteSelectionProvider } from "../components/quote-selection";

export default function Home() {
  return (
    <BookingModal>
      <StudioMotion />
      <a className="skip-link" href="#main">Перейти к содержанию</a>
      <QuoteSelectionProvider><main id="main" tabIndex={-1}>
        <Hero />
        <section className="section work" id="work" aria-labelledby="work-title">
          <div className="frame">
            <SectionHeading id="work-title" label="Портфолио" title="Работы ателье" description="Защита кузова, восстановление покрытия и уход за салоном." />
            <Gallery />
            <section className="comparison-section" id="comparison" aria-labelledby="comparison-title">
              <SectionHeading id="comparison-title" title="До и после" description="Как полировка меняет вид лака на Porsche 911 GT3 RS." />
              <Comparison />
            </section>
          </div>
        </section>
        <section className="section estimate" id="calculator" aria-labelledby="calculator-title">
          <div className="frame">
            <SectionHeading id="calculator-title" label="Запись в ателье" title="Калькулятор услуг" description="Выберите класс автомобиля и услуги. Стоимость и время работ обновятся сразу." />
            <Calculator />
          </div>
        </section>
        <section className="section price-section" id="prices" aria-labelledby="prices-title">
          <div className="frame">
            <SectionHeading id="prices-title" label="Услуги" title="Прайс-лист" description="Базовые цены для седана. Для вашего автомобиля поможет калькулятор." />
            <Prices />
          </div>
        </section>
        <Reviews />
      </main></QuoteSelectionProvider>
      <Footer />
    </BookingModal>
  );
}
