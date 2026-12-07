'use client';

import React, { useState } from 'react';
import { Check, Copy, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'sonner';

interface EndpointDoc {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  title: string;
  description: string;
  requiresToken: boolean;
  requestExample: string;
  responseExample: string;
  statusCodes: Array<{ code: number; label: string }>;
}

const ENDPOINTS: EndpointDoc[] = [
  {
    id: 'ping',
    method: 'GET',
    path: '/api/ping',
    title: 'Servis Sağlık Kontrolü',
    description:
      'Uygulamanın ve API katmanının ayakta olup olmadığını kontrol eder. Token gerektirmez.',
    requiresToken: false,
    requestExample: `curl -X GET https://proje-adim.vercel.app/api/ping`,
    responseExample: `{
  "ok": true
}`,
    statusCodes: [{ code: 200, label: 'API çalışıyor' }],
  },
  {
    id: 'list-tasks',
    method: 'GET',
    path: '/api/tasks',
    title: 'Tüm Görevleri Listele',
    description:
      'Supabase PostgreSQL veritabanındaki tüm görevleri JSON dizisi olarak döndürür.',
    requiresToken: true,
    requestExample: `curl -X GET https://proje-adim.vercel.app/api/tasks \\
  -H "Authorization: Bearer YOUR_API_KEY"`,
    responseExample: `[
  {
    "id": 1,
    "title": "Ödevi bitir",
    "done": false,
    "createdAt": "2026-12-07T10:00:00.000Z"
  },
  {
    "id": 2,
    "title": "Kütüphaneden kitap al",
    "done": true,
    "createdAt": "2026-12-07T10:00:00.000Z"
  }
]`,
    statusCodes: [
      { code: 200, label: 'Görev listesi döndürüldü' },
      { code: 401, label: 'Geçersiz veya eksik API anahtarı' },
      { code: 500, label: 'Sunucu veya veritabanı hatası' },
    ],
  },
  {
    id: 'get-task',
    method: 'GET',
    path: '/api/tasks/:id',
    title: 'Tek Görev Getir',
    description:
      'Belirtilen tam sayı ID değerine sahip tek bir görevi döndürür.',
    requiresToken: true,
    requestExample: `curl -X GET https://proje-adim.vercel.app/api/tasks/1 \\
  -H "Authorization: Bearer YOUR_API_KEY"`,
    responseExample: `{
  "id": 1,
  "title": "Ödevi bitir",
  "done": false,
  "createdAt": "2026-12-07T10:00:00.000Z"
}`,
    statusCodes: [
      { code: 200, label: 'Görev bulundu ve döndürüldü' },
      { code: 400, label: 'Geçersiz ID formatı' },
      { code: 401, label: 'Geçersiz veya eksik API anahtarı' },
      { code: 404, label: 'Görev bulunamadı' },
      { code: 500, label: 'Sunucu hatası' },
    ],
  },
  {
    id: 'create-task',
    method: 'POST',
    path: '/api/tasks',
    title: 'Yeni Görev Oluştur',
    description:
      'Veritabanına yeni bir görev ekler. Başlık (title) alanı zorunludur ve boş olamaz.',
    requiresToken: true,
    requestExample: `curl -X POST https://proje-adim.vercel.app/api/tasks \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"title": "Yeni görev"}'`,
    responseExample: `{
  "id": 4,
  "title": "Yeni görev",
  "done": false,
  "createdAt": "2026-12-07T11:15:00.000Z"
}`,
    statusCodes: [
      { code: 201, label: 'Yeni görev oluşturuldu' },
      { code: 400, label: 'Boş başlık veya geçersiz JSON gövdesi' },
      { code: 401, label: 'Geçersiz veya eksik API anahtarı' },
      { code: 500, label: 'Sunucu hatası' },
    ],
  },
  {
    id: 'update-task',
    method: 'PUT',
    path: '/api/tasks/:id',
    title: 'Görevi Güncelle',
    description:
      'Gönderilen title ve/veya done alanlarını günceller. Yalnızca gönderilen alanlar değiştirilir.',
    requiresToken: true,
    requestExample: `curl -X PUT https://proje-adim.vercel.app/api/tasks/1 \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"title": "Güncellenmiş görev", "done": true}'`,
    responseExample: `{
  "id": 1,
  "title": "Güncellenmiş görev",
  "done": true,
  "createdAt": "2026-12-07T10:00:00.000Z"
}`,
    statusCodes: [
      { code: 200, label: 'Görev güncellendi' },
      { code: 400, label: 'Boş başlık veya hatalı istek gövdesi' },
      { code: 401, label: 'Geçersiz veya eksik API anahtarı' },
      { code: 404, label: 'Görev bulunamadı' },
      { code: 500, label: 'Sunucu hatası' },
    ],
  },
  {
    id: 'delete-task',
    method: 'DELETE',
    path: '/api/tasks/:id',
    title: 'Görevi Sil',
    description:
      'Belirtilen ID değerine sahip görevi Supabase veritabanından kalıcı olarak siler.',
    requiresToken: true,
    requestExample: `curl -X DELETE https://proje-adim.vercel.app/api/tasks/4 \\
  -H "Authorization: Bearer YOUR_API_KEY"`,
    responseExample: `{
  "deleted": 4
}`,
    statusCodes: [
      { code: 200, label: 'Görev silindi' },
      { code: 400, label: 'Geçersiz ID formatı' },
      { code: 401, label: 'Geçersiz veya eksik API anahtarı' },
      { code: 404, label: 'Görev bulunamadı' },
      { code: 500, label: 'Sunucu hatası' },
    ],
  },
  {
    id: 'weather',
    method: 'GET',
    path: '/api/hava',
    title: 'Hava Durumu (Open-Meteo Proxy)',
    description:
      'Sunucu tarafından Open-Meteo servisine istek atar. Varsayılan şehir Ankara\'dır. Desteklenen şehirler: Ankara, İstanbul, İzmir, Antalya, Eskişehir, Bursa.',
    requiresToken: false,
    requestExample: `curl -X GET "https://proje-adim.vercel.app/api/hava?city=Ankara"`,
    responseExample: `{
  "city": "Ankara",
  "temperature": 12,
  "windSpeed": 8,
  "unit": "°C",
  "updatedAt": "2026-12-07T10:00:00.000Z"
}`,
    statusCodes: [
      { code: 200, label: 'Anlık hava durumu verisi döndürüldü' },
      { code: 400, label: 'Desteklenmeyen şehir adı' },
      { code: 502, label: 'Harici Open-Meteo servisine ulaşılamadı' },
    ],
  },
];

const METHOD_STYLES: Record<EndpointDoc['method'], string> = {
  GET: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  POST: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  PUT: 'border-amber-200 bg-amber-50 text-amber-700',
  DELETE: 'border-rose-200 bg-rose-50 text-rose-700',
};

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(`${label} panoya kopyalandı.`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Kopyalama başarısız oldu.');
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
    >
      {copied ? (
        <Check className="h-3 w-3 text-emerald-400" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
      {copied ? 'Kopyalandı' : 'Kopyala'}
    </button>
  );
}

export function ApiDocsClient() {
  return (
    <div className="space-y-6">
      {/* Güvenlik & CORS Özeti */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Kimlik Doğrulama (Bearer Token)
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Korumalı uç noktalarda <code className="font-mono">Authorization</code>{' '}
            başlığı zorunludur. URL parametresi (<code className="font-mono">?token=</code>)
            güvenlik nedeniyle kabul edilmez.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-100">
            Authorization: Bearer YOUR_API_KEY
          </pre>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            CORS &amp; Preflight (OPTIONS) Politikası
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Farklı Vercel uygulamalarından gelen tarayıcı isteklerinin çalışabilmesi için
            tüm API yanıtları aşağıdaki CORS başlıklarını içerir ve{' '}
            <code className="font-mono">OPTIONS</code> istekleri token kontrolü olmadan{' '}
            <code className="font-mono">HTTP 204</code> döndürür:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
            {`Access-Control-Allow-Origin: *
Access-Control-Allow-Headers: Authorization, Content-Type
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS`}
          </pre>
        </div>
      </section>

      {/* Endpoint Kartları */}
      <div className="space-y-5">
        {ENDPOINTS.map((ep) => (
          <section
            key={ep.id}
            className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={clsx(
                    'rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold',
                    METHOD_STYLES[ep.method]
                  )}
                >
                  {ep.method}
                </span>
                <code className="font-mono text-sm font-semibold text-slate-900">
                  {ep.path}
                </code>
                <span className="text-sm font-medium text-slate-600">
                  — {ep.title}
                </span>
              </div>

              <span
                className={clsx(
                  'inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
                  ep.requiresToken
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                )}
              >
                {ep.requiresToken ? (
                  <>
                    <Lock className="h-3 w-3" />
                    Token Gerekli
                  </>
                ) : (
                  <>
                    <Unlock className="h-3 w-3" />
                    Token Gerekmez
                  </>
                )}
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {ep.description}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2">
                  <span className="font-mono text-[11px] text-slate-400">
                    Örnek Request
                  </span>
                  <CopyButton text={ep.requestExample} label="Örnek istek" />
                </div>
                <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-slate-100">
                  {ep.requestExample}
                </pre>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2">
                  <span className="font-mono text-[11px] text-slate-400">
                    Örnek Response (JSON)
                  </span>
                  <CopyButton text={ep.responseExample} label="Örnek yanıt" />
                </div>
                <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
                  {ep.responseExample}
                </pre>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Durum Kodları:
              </span>
              {ep.statusCodes.map((sc) => (
                <span
                  key={sc.code}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                >
                  <code className="font-mono font-semibold text-slate-900">
                    {sc.code}
                  </code>
                  <span className="text-slate-500">{sc.label}</span>
                </span>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
