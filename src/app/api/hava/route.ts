import type { NextRequest } from 'next/server';
import { errorWithCors, jsonWithCors, optionsResponse } from '@/lib/api/cors';
import { findSupportedCity, SUPPORTED_CITIES } from '@/lib/weather/cities';
import type { WeatherData } from '@/types/task';

export const dynamic = 'force-dynamic';

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    wind_speed_10m?: number;
    time?: string;
  };
  current_units?: {
    temperature_2m?: string;
  };
}

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: NextRequest) {
  const cityParam = request.nextUrl.searchParams.get('city');
  const requestedCity = cityParam && cityParam.trim() ? cityParam.trim() : 'Ankara';

  const city = findSupportedCity(requestedCity);
  if (!city) {
    const allowed = SUPPORTED_CITIES.map((c) => c.name).join(', ');
    return errorWithCors(
      `Desteklenmeyen şehir: "${requestedCity}". Desteklenen şehirler: ${allowed}`,
      400
    );
  }

  const upstreamUrl = new URL('https://api.open-meteo.com/v1/forecast');
  upstreamUrl.searchParams.set('latitude', String(city.latitude));
  upstreamUrl.searchParams.set('longitude', String(city.longitude));
  upstreamUrl.searchParams.set('current', 'temperature_2m,wind_speed_10m');

  try {
    const response = await fetch(upstreamUrl.toString(), {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      return errorWithCors(
        'Hava durumu servisinden geçerli yanıt alınamadı',
        502
      );
    }

    const raw = (await response.json()) as OpenMeteoResponse;
    const temperature = raw.current?.temperature_2m;
    const windSpeed = raw.current?.wind_speed_10m;

    if (typeof temperature !== 'number' || typeof windSpeed !== 'number') {
      return errorWithCors(
        'Hava durumu verisi beklenen formatta değil',
        502
      );
    }

    const weather: WeatherData = {
      city: city.name,
      temperature: Math.round(temperature * 10) / 10,
      windSpeed: Math.round(windSpeed * 10) / 10,
      unit: raw.current_units?.temperature_2m || '°C',
      updatedAt: new Date().toISOString(),
    };

    return jsonWithCors(weather, 200);
  } catch (err) {
    console.error('[TaskFlow Weather] Open-Meteo isteği başarısız:', err);
    return errorWithCors(
      'Harici hava durumu servisine şu anda ulaşılamıyor. Lütfen daha sonra tekrar deneyin.',
      502
    );
  }
}
