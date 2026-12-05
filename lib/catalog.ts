export const vehicleClasses = [
  { id: "sedan", label: "Седан", factor: 1 },
  { id: "crossover", label: "Кроссовер", factor: 1.15 },
  { id: "suv", label: "Внедорожник", factor: 1.3 },
  { id: "sports", label: "Спорткар", factor: 1.45 },
] as const;

export const services = {
  film: { label: "Оклейка зон риска полиуретаном", price: 65000, hours: 16 },
  ceramic: { label: "Керамика в 3 слоя", price: 34000, hours: 8 },
  interior: { label: "Химчистка с разбором", price: 24000, hours: 8 },
  noise: { label: "Шумоизоляция арок", price: 22000, hours: 6 },
  polish: { label: "Полировка кузова", price: 19000, hours: 6 },
} as const;

export type VehicleClass = typeof vehicleClasses[number]["id"];
export type ServiceId = keyof typeof services;

export function calculateQuote(vehicle: VehicleClass, selected: readonly ServiceId[]) {
  const factor = vehicleClasses.find((item) => item.id === vehicle)!.factor;
  const base = selected.reduce((total, id) => total + services[id].price, 0);
  const hours = selected.reduce((total, id) => total + services[id].hours, 0);
  return { price: Math.round(base * factor), hours };
}

const currency = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

export const money = (amount: number) => currency.format(amount);

export const priceCategories = [
  { label: "Защита пленкой", rows: [
    services.film,
    { label: "Оклейка передней части кузова", price: 95000 },
    { label: "Оклейка кузова целиком", price: 230000 },
  ] },
  { label: "Полировка и керамика", rows: [
    services.polish, services.ceramic,
    { label: "Защитное покрытие стёкол", price: 5500 },
  ] },
  { label: "Детейлинг салона", rows: [
    services.interior,
    { label: "Чистка и защита кожи", price: 8500 },
    { label: "Детейлинг багажника", price: 5500 },
  ] },
  { label: "Тюнинг и ТО", rows: [
    services.noise,
    { label: "Установка кузовного обвеса", price: 30000 },
    { label: "Плановое техническое обслуживание", price: 15000 },
  ] },
] as const;
