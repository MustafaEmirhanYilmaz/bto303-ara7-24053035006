'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  XCircle,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

interface ConsoleResponse {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  bodyText: string;
  isJson: boolean;
  targetUrl: string;
}

interface ConsoleErrorState {
  title: string;
  message: string;
  durationMs: number;
  targetUrl: string;
}

const HTTP_STATUS_TR: Record<number, string> = {
  200: 'Başarılı',
  201: 'Oluşturuldu',
  204: 'İçerik Yok',
  400: 'Hatalı İstek',
  401: 'Yetkisiz Erişim (Token Hatası)',
  403: 'Erişim Reddedildi',
  404: 'Bulunamadı',
  405: 'Metot İzin Verilmiyor',
  500: 'Sunucu Hatası',
  502: 'Harici Servis Hatası',
};

const QUICK_PATHS = ['/api/ping', '/api/tasks', '/api/tasks/1', '/api/hava?city=Ankara'];

export function ApiConsoleClient() {
  const [ownOrigin, setOwnOrigin] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [method, setMethod] = useState<HttpMethod>('GET');
  const [path, setPath] = useState('/api/tasks');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [requestBody, setRequestBody] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [response, setResponse] = useState<ConsoleResponse | null>(null);
  const [requestError, setRequestError] = useState<ConsoleErrorState | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const origin = window.location.origin.replace(/\/+$/, '');
      setOwnOrigin(origin);
      setBaseUrl((prev) => prev || origin);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const bodyAllowed = method === 'POST' || method === 'PUT';

  function normalizeBaseUrl(raw: string): string {
    return raw.trim().replace(/\/+$/, '');
  }

  function normalizePath(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return '/';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }

  function applyPresetList() {
    setMethod('GET');
    setPath('/api/tasks');
    setRequestBody('');
    toast.info('Listele şablonu forma dolduruldu.');
  }

  function applyPresetCreate() {
    setMethod('POST');
    setPath('/api/tasks');
    setRequestBody(
      JSON.stringify({ title: 'API Konsolundan eklenen görev' }, null, 2)
    );
    toast.info('Görev ekle şablonu forma dolduruldu.');
  }

  function applyPresetNoAuth() {
    setMethod('GET');
    setPath('/api/tasks');
    setToken('');
    setRequestBody('');
    toast.info('Anahtarsız deneme şablonu forma dolduruldu.');
  }

  function handleResetOwnServer() {
    if (ownOrigin) {
      setBaseUrl(ownOrigin);
      toast.success('Sunucu adresi kendi uygulamanıza ayarlandı.');
    }
  }

  async function handleSendRequest(e: React.FormEvent) {
    e.preventDefault();

    const cleanBase = normalizeBaseUrl(baseUrl);
    if (!cleanBase) {
      toast.error('Lütfen geçerli bir sunucu adresi girin.');
      return;
    }

    try {
      const parsedBase = new URL(cleanBase);
      if (parsedBase.protocol !== 'http:' && parsedBase.protocol !== 'https:') {
        toast.error('Sunucu adresi http:// veya https:// ile başlamalıdır.');
        return;
      }
    } catch {
      toast.error('Geçerli bir sunucu URL adresi girin (ör. https://proje.vercel.app).');
      return;
    }

    const cleanPath = normalizePath(path);
    const targetUrl = `${cleanBase}${cleanPath}`;

    // Normalize input field visually
    setBaseUrl(cleanBase);
    setPath(cleanPath);

    let payloadToSend: string | undefined;
    if (bodyAllowed && requestBody.trim().length > 0) {
      try {
        JSON.parse(requestBody);
        payloadToSend = requestBody;
      } catch {
        toast.error('Request body geçerli bir JSON formatında olmalıdır.');
        return;
      }
    }

    setIsSending(true);
    setResponse(null);
    setRequestError(null);

    const headers: Record<string, string> = {};
    const cleanToken = token.trim();
    if (cleanToken) {
      headers['Authorization'] = `Bearer ${cleanToken}`;
    }
    if (bodyAllowed && payloadToSend !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);
    const startedAt = performance.now();

    try {
      const res = await fetch(targetUrl, {
        method,
        headers,
        body: bodyAllowed ? payloadToSend : undefined,
        mode: 'cors',
        cache: 'no-store',
        signal: controller.signal,
      });

      const durationMs = Math.round(performance.now() - startedAt);
      const rawText = await res.text();

      let formattedText = rawText;
      let isJson = false;
      if (rawText.trim()) {
        try {
          const parsed = JSON.parse(rawText);
          formattedText = JSON.stringify(parsed, null, 2);
          isJson = true;
        } catch {
          isJson = false;
        }
      }

      const statusLabel =
        HTTP_STATUS_TR[res.status] || res.statusText || 'Yanıt Alındı';

      setResponse({
        ok: res.ok,
        status: res.status,
        statusText: res.statusText ? `${res.statusText} (${statusLabel})` : statusLabel,
        durationMs,
        bodyText: formattedText || '(Boş yanıt gövdesi)',
        isJson,
        targetUrl,
      });
    } catch (err) {
      const durationMs = Math.round(performance.now() - startedAt);
      if (err instanceof DOMException && err.name === 'AbortError') {
        setRequestError({
          title: 'İstek Zaman Aşımına Uğradı',
          message:
            'Sunucu 15 saniye içinde yanıt vermedi. Adresin erişilebilir olduğundan emin olun.',
          durationMs,
          targetUrl,
        });
      } else {
        setRequestError({
          title: 'Ağ veya CORS Bağlantı Hatası',
          message:
            'Tarayıcı hedef sunucuya bağlanamadı. Hedef API sunucusunda CORS başlıkları (Access-Control-Allow-Origin, Authorization) eksik olabilir, sunucu adresi hatalı olabilir veya HTTPS sayfasından HTTP adrese istek engellenmiş olabilir.',
          durationMs,
          targetUrl,
        });
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsSending(false);
    }
  }

  async function handleCopyResponse() {
    if (!response?.bodyText) return;
    try {
      await navigator.clipboard.writeText(response.bodyText);
      setCopied(true);
      toast.success('Yanıt panoya kopyalandı.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Kopyalama başarısız oldu.');
    }
  }

  const methodBadgeColor: Record<HttpMethod, string> = {
    GET: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    POST: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    PUT: 'text-amber-700 bg-amber-50 border-amber-200',
    DELETE: 'text-rose-700 bg-rose-50 border-rose-200',
  };

  return (
    <div className="space-y-6">
      {/* Hazır Örnek Butonları */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Hazır İstek Şablonları
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={applyPresetList}
            >
              A) Listele (GET)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={applyPresetCreate}
            >
              B) Görev Ekle (POST)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={applyPresetNoAuth}
            >
              C) Anahtarsız Dene (401)
            </Button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Sol Kolon: İstek Formu */}
        <form
          onSubmit={handleSendRequest}
          className="space-y-5 rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs xl:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">İstek Oluşturucu</h2>
            </div>
            <span
              className={clsx(
                'rounded-md border px-2 py-0.5 font-mono text-xs font-semibold',
                methodBadgeColor[method]
              )}
            >
              {method}
            </span>
          </div>

          {/* 1. Sunucu Adresi */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="console-base-url"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                Sunucu Adresi (Kendi veya Arkadaşının Vercel Adresi)
              </label>
              <button
                type="button"
                onClick={handleResetOwnServer}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Kendi API&apos;m
              </button>
            </div>
            <input
              id="console-base-url"
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://proje-adim.vercel.app"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {/* 2. HTTP Metodu & 3. API Yolu */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label
                htmlFor="console-method"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                HTTP Metodu
              </label>
              <select
                id="console-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as HttpMethod)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>

            <div className="sm:col-span-8">
              <label
                htmlFor="console-path"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                API Yolu
              </label>
              <input
                id="console-path"
                type="text"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="/api/tasks"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {/* Hızlı Yol Seçimi */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400">Hızlı yollar:</span>
            {QUICK_PATHS.map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => setPath(quick)}
                className={clsx(
                  'rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer',
                  path === quick
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                )}
              >
                {quick}
              </button>
            ))}
          </div>

          {/* 4. Bearer Token */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="console-token"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                API Token (<code className="font-mono">Authorization: Bearer ...</code>)
              </label>
              <span className="text-[11px] text-slate-400">Tarayıcıda saklanmaz</span>
            </div>
            <div className="relative">
              <input
                id="console-token"
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoComplete="off"
                placeholder="tk_... (Kendi veya arkadaşının token'ını gir)"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-10 pl-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={showToken ? 'Token gizle' : 'Token göster'}
              >
                {showToken ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* 5. JSON Request Body */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="console-body"
                className="text-xs font-medium text-slate-700"
              >
                JSON Request Body
              </label>
              {!bodyAllowed && (
                <span className="text-[11px] text-amber-600">
                  {method} isteklerinde body gönderilmez
                </span>
              )}
            </div>
            <textarea
              id="console-body"
              rows={6}
              value={requestBody}
              onChange={(e) => setRequestBody(e.target.value)}
              disabled={!bodyAllowed}
              placeholder={
                bodyAllowed
                  ? '{\n  "title": "Yeni görev"\n}'
                  : `${method} metodunda istek gövdesi devre dışıdır.`
              }
              className={clsx(
                'w-full rounded-lg border px-3 py-2.5 font-mono text-xs focus:outline-none focus:ring-2',
                bodyAllowed
                  ? 'border-slate-300 bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:ring-indigo-200'
                  : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
              )}
            />
          </div>

          {/* 6. Gönder Butonu */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="truncate font-mono text-[11px] text-slate-500">
              Hedef: {normalizeBaseUrl(baseUrl) || '...'}
              {normalizePath(path)}
            </p>
            <Button
              type="submit"
              variant="primary"
              loading={isSending}
              disabled={isSending}
              className="shrink-0"
            >
              {!isSending && <Send className="h-3.5 w-3.5" />}
              {isSending ? 'Gönderiliyor...' : 'Gönder'}
            </Button>
          </div>
        </form>

        {/* Sağ Kolon: Yanıt Ekranı */}
        <section className="flex flex-col rounded-xl border border-slate-200/80 bg-white shadow-xs xl:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Yanıt İnceleyici</h2>
            {response && (
              <button
                type="button"
                onClick={() => void handleCopyResponse()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? 'Kopyalandı' : 'Yanıtı Kopyala'}
              </button>
            )}
          </div>

          <div className="flex flex-1 flex-col p-5">
            {!response && !requestError && !isSending && (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-14 text-center">
                <Terminal className="h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  Henüz bir istek gönderilmedi
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Soldaki formu doldurun veya üstteki hazır örnek butonlarından birini
                  seçip <span className="font-semibold">Gönder</span> butonuna basın.
                </p>
              </div>
            )}

            {isSending && (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/50 py-14 text-center">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                <p className="mt-3 text-xs font-medium text-slate-600">
                  İstek doğrudan hedef sunucuya gönderiliyor...
                </p>
              </div>
            )}

            {requestError && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
                  <div className="flex items-center gap-2 text-rose-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-semibold">{requestError.title}</span>
                  </div>
                  <span className="font-mono text-xs text-rose-600 tabular-nums">
                    {requestError.durationMs} ms
                  </span>
                </div>
                <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
                  {requestError.message}
                </p>
                <p className="font-mono text-[11px] text-slate-400 break-all">
                  İstek URL: {requestError.targetUrl}
                </p>
              </div>
            )}

            {response && (
              <div className="flex flex-1 flex-col space-y-4">
                <div
                  className={clsx(
                    'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3',
                    response.ok
                      ? 'border-emerald-200 bg-emerald-50/80'
                      : 'border-rose-200 bg-rose-50/80'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    {response.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-600" />
                    )}
                    <span
                      className={clsx(
                        'font-mono text-sm font-bold tabular-nums',
                        response.ok ? 'text-emerald-700' : 'text-rose-700'
                      )}
                    >
                      HTTP {response.status}
                    </span>
                    <span
                      className={clsx(
                        'text-xs font-medium',
                        response.ok ? 'text-emerald-700' : 'text-rose-700'
                      )}
                    >
                      {response.statusText}
                    </span>
                  </div>

                  <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono text-xs font-medium text-slate-700 tabular-nums">
                    {response.durationMs} ms
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 font-mono break-all">
                  {method} {response.targetUrl}
                </div>

                <div className="flex-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                  <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-[11px] text-slate-400">
                    <span className="font-mono">
                      {response.isJson ? 'application/json' : 'text/plain'}
                    </span>
                    <span>{response.ok ? 'Başarılı Yanıt' : 'Hata Yanıtı'}</span>
                  </div>
                  <pre className="max-h-[380px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
                    {response.bodyText}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
