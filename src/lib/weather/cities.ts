export interface CityCoordinate {
  name: string;
  slug: string;
  latitude: number;
  longitude: number;
}

export const SUPPORTED_CITIES: CityCoordinate[] = [
  { name: 'Ankara', slug: 'ankara', latitude: 39.93, longitude: 32.86 },
  { name: 'İstanbul', slug: 'istanbul', latitude: 41.0082, longitude: 28.9784 },
  { name: 'İzmir', slug: 'izmir', latitude: 38.4237, longitude: 27.1428 },
  { name: 'Antalya', slug: 'antalya', latitude: 36.8969, longitude: 30.7133 },
  { name: 'Eskişehir', slug: 'eskisehir', latitude: 39.7767, longitude: 30.5206 },
  { name: 'Bursa', slug: 'bursa', latitude: 40.1885, longitude: 29.061 },
];

function normalizeCityKey(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

export function findSupportedCity(cityQuery: string): CityCoordinate | null {
  const normalized = normalizeCityKey(cityQuery);
  return SUPPORTED_CITIES.find((city) => city.slug === normalized) ?? null;
}
