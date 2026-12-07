'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  CloudSun,
  RefreshCw,
  Server,
  XCircle,
} from 'lucide-react';
import { clsx } from 'clsx';
import type { Task, WeatherData } from '@/types/task';

interface LiveStatusCardsProps {
  recentTasks: Task[];
}

interface PingResult {
  status: 'loading' | 'ok' | 'error';
  latencyMs?: number;
  detail: string;
}

interface WeatherStatusResult {
  status: 'loading' | 'ok' | 'error';
  data?: WeatherData;
  detail: string;
}

export function LiveStatusCards({ recentTasks }: LiveStatusCardsProps) {
  const [ping, setPing] = useState<PingResult>({
    status: 'loading',
    detail: 'Kontrol ediliyor...',
  });
  const [weather, setWeather] = useState<WeatherStatusResult>({
    status: 'loading',
    detail: 'Kontrol ediliyor...',
  });

  const checkServices = useCallback(async () => {
    setPing({ status: 'loading', detail: 'İstek gönderiliyor...' });
    setWeather({ status: 'loading', detail: 'Open-Meteo kontrol ediliyor...' });

    const pingStart = performance.now();
    try {
      const res = await fetch('/api/ping', {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      const elapsed = Math.round(performance.now() - pingStart);
      if (res.ok) {
        const body = (await res.json()) as { ok?: boolean };
        if (body?.ok === true) {
          setPing({
            status: 'ok',
            latencyMs: elapsed,
            detail: `HTTP 200 · { "ok": true }`,
          });
        } else {
          setPing({ status: 'error', detail: 'Beklenmeyen yanıt biçimi' });
        }
      } else {
        setPing({ status: 'error', detail: `HTTP ${res.status} hatası` });
      }
    } catch {
      setPing({ status: 'error', detail: 'API yanıt vermedi' });
    }

    try {
      const res = await fetch('/api/hava?city=Ankara', {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = (await res.json()) as WeatherData;
        setWeather({
          status: 'ok',
          data,
          detail: `${data.city}: ${data.temperature}${data.unit}, Rüzgar ${data.windSpeed} km/sa`,
        });
      } else {
        setWeather({
          status: 'error',
          detail: `HTTP ${res.status} — Harici servis hatası`,
        });
      }
    } catch {
      setWeather({
        status: 'error',
        detail: 'Hava durumu endpoint bağlantısı başarısız',
      });
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkServices();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkServices]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* API Çalışma Durumu */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Server className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                API Çalışma Durumu
              </h3>
              <p className="font-mono text-[11px] text-slate-500">GET /api/ping</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void checkServices()}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Servis durumunu yenile"
          >
            <RefreshCw
              className={clsx('h-4 w-4', ping.status === 'loading' && 'animate-spin')}
            />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5">
          <div className="flex items-center gap-2">
            {ping.status === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : ping.status === 'error' ? (
              <XCircle className="h-4 w-4 text-rose-600" />
            ) : (
              <RefreshCw className="h-4 w-4 animate-spin text-amber-500" />
            )}
            <span className="text-xs font-semibold text-slate-800">
              {ping.status === 'ok'
                ? 'Çalışıyor'
                : ping.status === 'error'
                  ? 'Hata'
                  : 'Kontrol Ediliyor'}
            </span>
          </div>
          {ping.latencyMs !== undefined && (
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {ping.latencyMs} ms
            </span>
          )}
        </div>
        <p className="mt-2 font-mono text-xs text-slate-500">{ping.detail}</p>
      </div>

      {/* Harici API Bağlantı Durumu */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <CloudSun className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Harici API Bağlantısı
              </h3>
              <p className="font-mono text-[11px] text-slate-500">
                Open-Meteo · /api/hava
              </p>
            </div>
          </div>
          <Link
            href="/hava-durumu"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Detay
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5">
          <div className="flex items-center gap-2">
            {weather.status === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : weather.status === 'error' ? (
              <XCircle className="h-4 w-4 text-rose-600" />
            ) : (
              <RefreshCw className="h-4 w-4 animate-spin text-amber-500" />
            )}
            <span className="text-xs font-semibold text-slate-800">
              {weather.status === 'ok'
                ? 'Bağlı'
                : weather.status === 'error'
                  ? 'Erişim Hatası'
                  : 'Bağlanıyor'}
            </span>
          </div>
          {weather.data && (
            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
              {weather.data.temperature}
              {weather.data.unit}
            </span>
          )}
        </div>
        <p className="mt-2 truncate text-xs text-slate-500">{weather.detail}</p>
      </div>

      {/* Son Eklenen Görevler */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Son Eklenen Görevler
            </h3>
            <p className="text-[11px] text-slate-500">En güncel 3 kayıt</p>
          </div>
          <Link
            href="/gorevler"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Tümü
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentTasks.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">Henüz görev kaydı bulunmuyor.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {recentTasks.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-1.5 text-xs"
              >
                <span className="truncate font-medium text-slate-700">
                  <span className="mr-1.5 font-mono text-slate-400">#{task.id}</span>
                  {task.title}
                </span>
                <span
                  className={clsx(
                    'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium',
                    task.done
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  )}
                >
                  {task.done ? 'Yapıldı' : 'Bekliyor'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
