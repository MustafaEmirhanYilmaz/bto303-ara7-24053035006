'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BookOpen,
  CheckSquare,
  CloudSun,
  FileCode2,
  Layers,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Terminal,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Genel Bakış', href: '/', icon: LayoutDashboard },
  { label: 'Görevlerim', href: '/gorevler', icon: CheckSquare },
  { label: 'API Test Konsolu', href: '/konsol', icon: Terminal },
  { label: 'Hava Durumu', href: '/hava-durumu', icon: CloudSun },
  { label: 'Nasıl Çalışır?', href: '/nasil-calisir', icon: BookOpen },
  { label: 'API Dokümantasyonu', href: '/api-dokumantasyonu', icon: FileCode2 },
];

type ApiHealthState = 'checking' | 'online' | 'offline';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiState, setApiState] = useState<ApiHealthState>('checking');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const checkApiPing = useCallback(async () => {
    setApiState('checking');
    const started = performance.now();
    try {
      const response = await fetch('/api/ping', {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      const elapsed = Math.round(performance.now() - started);
      if (response.ok) {
        const data = (await response.json()) as { ok?: boolean };
        if (data?.ok === true) {
          setApiState('online');
          setLatencyMs(elapsed);
          return;
        }
      }
      setApiState('offline');
      setLatencyMs(null);
    } catch {
      setApiState('offline');
      setLatencyMs(null);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkApiPing();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkApiPing]);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-slate-900">
              TaskFlow API
            </p>
            <p className="text-[11px] leading-tight text-slate-500">
              Görev Yönetimi &amp; REST API
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Menüyü kapat"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Ana menü">
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Platform Modülleri
        </p>
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={clsx(
                'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              )}
            >
              <Icon
                className={clsx(
                  'h-4 w-4 shrink-0 transition-colors',
                  isActive
                    ? 'text-indigo-600'
                    : 'text-slate-400 group-hover:text-slate-600'
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200/80 p-4">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-xs font-medium text-slate-700">
                API Bağlantı Durumu
              </span>
            </div>
            <button
              type="button"
              onClick={() => void checkApiPing()}
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white hover:text-slate-700"
              title="Bağlantıyı yeniden kontrol et"
              aria-label="API bağlantısını yenile"
            >
              <RefreshCw
                className={clsx('h-3.5 w-3.5', apiState === 'checking' && 'animate-spin')}
              />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={clsx(
                'h-2 w-2 rounded-full',
                apiState === 'online' && 'bg-emerald-500',
                apiState === 'offline' && 'bg-rose-500',
                apiState === 'checking' && 'animate-pulse bg-amber-400'
              )}
            />
            <span className="text-xs font-medium text-slate-700">
              {apiState === 'online' && 'Çevrimiçi (200 OK)'}
              {apiState === 'offline' && 'Bağlantı Hatası'}
              {apiState === 'checking' && 'Kontrol ediliyor...'}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <code className="font-mono">GET /api/ping</code>
            {apiState === 'online' && latencyMs !== null && (
              <span className="font-mono tabular-nums">{latencyMs} ms</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            aria-label="Menüyü aç"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <Layers className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">TaskFlow API</span>
          </Link>
        </div>
        <span
          className={clsx(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
            apiState === 'online' && 'bg-emerald-50 text-emerald-700',
            apiState === 'offline' && 'bg-rose-50 text-rose-700',
            apiState === 'checking' && 'bg-amber-50 text-amber-700'
          )}
        >
          <span
            className={clsx(
              'h-1.5 w-1.5 rounded-full',
              apiState === 'online' && 'bg-emerald-500',
              apiState === 'offline' && 'bg-rose-500',
              apiState === 'checking' && 'bg-amber-400'
            )}
          />
          {apiState === 'online' ? 'API Aktif' : apiState === 'offline' ? 'Çevrimdışı' : 'Kontrol'}
        </span>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
