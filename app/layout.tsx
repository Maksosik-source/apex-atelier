import type { Metadata } from "next";
import "@fontsource-variable/inter-tight";
import "@fontsource-variable/manrope";
import "lenis/dist/lenis.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "APEX ATELIER — детейлинг и тюнинг",
  description: "Защита кузова, полировка, керамика, детейлинг салона и тюнинг. Рассчитайте стоимость работ для вашего автомобиля.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
