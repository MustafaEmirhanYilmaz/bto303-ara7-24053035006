'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Clock,
  CloudSun,
  MapPin,
  RefreshCw,
  Server,
  Thermometer,
  Wind,
} from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from '@/components/ui/button';
import { SUPPORTED_CITIES } from '@/lib/weather/cities';
import type { WeatherData } from '@/types/task';

function formatUpdatedAt(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function WeatherClient() {
  const [selectedCity, setSelectedCity] = useState('Ankara');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWeather = useCallback(async (city: string, showSpinner = true) => {
    if (showSpinner) {
      setLoading(true);
    }
    setError(null);
    try {
      const response = await fetch(
        `/api/hava?city=${encodeURIComponent(city)}`,
        {
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
        }
      );

      const data = (await response.json()) as WeatherData & { error?: string };
      if (!response.ok) {
        setError(data.error || 'Hava durumu bilgisi alınamadı.');
        return;
      }

      setWeather(data);
    } catch {
      setError(
        'Sunucuya veya harici hava durumu servisine bağlanılamadı. Lütfen tekrar deneyin.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  function handleSelectCity(city: string) {
    setSelectedCity(city);
    setLoading(true);
    setError(null);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(
          `/api/hava?city=${encodeURIComponent(selectedCity)}`,
          {
            cache: 'no-store',
            signal: AbortSignal.timeout(10000),
          }
        );
        const data = (await response.json()) as WeatherData & { error?: string };
        if (cancelled) return;
        if (!response.ok) {
          setError(data.error || 'Hava durumu bilgisi alınamadı.');
        } else {
          setWeather(data);
        }
      } catch {
        if (!cancelled) {
          setError(
            'Sunucuya veya harici hava durumu servisine bağlanılamadı. Lütfen tekrar deneyin.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedCity]);

  return (
    <div className="space-y-6">
      {/* Şehir Seçim Kartı */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Şehir Seçimi</h2>
            <p className="text-xs text-slate-500">
              İstek tarayıcıdan önce sunucumuzdaki{' '}
              <code className="font-mono text-indigo-600">
                GET /api/hava?city={selectedCity}
              </code>{' '}
              uç noktasına gider.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Şehir seçin"
              value={selectedCity}
              onChange={(e) => handleSelectCity(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {SUPPORTED_CITIES.map((city) => (
                <option key={city.slug} value={city.name}>
                  {city.name}
                </option>
              ))}
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={loading}
              onClick={() => void loadWeather(selectedCity)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Yenile
            </Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {SUPPORTED_CITIES.map((city) => {
            const active = selectedCity === city.name;
            return (
              <button
                key={city.slug}
                type="button"
                onClick={() => handleSelectCity(city.name)}
                className={clsx(
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                )}
              >
                <MapPin className="h-3.5 w-3.5" />
                {city.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Hava Durumu Kartı */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-semibold">Hava Durumu Alınamadı</p>
                <p className="mt-1 text-xs text-rose-700">{error}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadWeather(selectedCity)}
              className="border-rose-300 bg-white text-rose-700 hover:bg-rose-100"
            >
              Tekrar Dene
            </Button>
          </div>
        </div>
      )}

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-8">
          {loading && !weather ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
              <p className="mt-3 text-sm font-medium text-slate-600">
                {selectedCity} için anlık veriler Open-Meteo üzerinden alınıyor...
              </p>
            </div>
          ) : weather ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
                    <MapPin className="h-3.5 w-3.5" />
                    Türkiye · Anlık Ölçüm
                  </div>
                  <h3 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
                    {weather.city}
                  </h3>
                </div>

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-100 text-indigo-600">
                  <CloudSun className="h-8 w-8" />
                </div>
              </div>

              <div className="flex items-baseline gap-2 border-y border-slate-100 py-6">
                <span className="text-6xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {weather.temperature}
                </span>
                <span className="text-2xl font-semibold text-indigo-600">
                  {weather.unit}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Thermometer className="h-4 w-4 text-indigo-600" />
                    Sıcaklık Birimi
                  </div>
                  <p className="mt-2 text-lg font-semibold text-slate-900">
                    {weather.unit} (Santigrat)
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Wind className="h-4 w-4 text-violet-600" />
                    Rüzgar Hızı
                  </div>
                  <p className="mt-2 text-lg font-semibold text-slate-900 tabular-nums">
                    {weather.windSpeed} km/sa
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Clock className="h-4 w-4 text-slate-600" />
                    Güncellenme Zamanı
                  </div>
                  <p className="mt-2 text-xs font-semibold leading-snug text-slate-900">
                    {formatUpdatedAt(weather.updatedAt)}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Mimari Bilgi & JSON Önizleme */}
        <aside className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Server className="h-4 w-4" />
              </span>
              <h3 className="text-sm font-semibold text-slate-900">
                Sunucu Taraflı Proxy Akışı
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Tarayıcı doğrudan Open-Meteo adresine bağlanmaz. İstek önce kendi Next.js
              sunucumuzdaki <code className="font-mono text-indigo-600">/api/hava</code>{' '}
              endpoint&apos;ine gelir; sunucu Open-Meteo verisini çekip yalnızca gerekli
              alanları sade JSON olarak döndürür.
            </p>
          </div>

          {weather && (
            <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              <div className="border-b border-slate-800 px-3.5 py-2 font-mono text-[11px] text-slate-400">
                GET /api/hava?city={weather.city}
              </div>
              <pre className="overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-slate-100">
                {JSON.stringify(weather, null, 2)}
              </pre>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
