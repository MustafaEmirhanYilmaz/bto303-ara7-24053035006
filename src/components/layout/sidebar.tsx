'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Cloud,
  FolderOpen,
  Users,
  Star,
  Clock,
  Trash2,
  Settings,
  Info,
  HardDrive,
  User,
  X,
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { StorageQuota } from '@/types';
import { clsx } from 'clsx';

interface SidebarProps {
  quota: StorageQuota;
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ quota, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();

  const navItems = [
    { label: 'Ana Sayfa', href: '/dashboard', icon: HardDrive },
    { label: 'Dosyalarım', href: '/dashboard/dosyalar', icon: FolderOpen },
    { label: 'Benimle Paylaşılanlar', href: '/dashboard/paylasilanlar', icon: Users },
    { label: 'Yıldızlılar', href: '/dashboard/yildizlilar', icon: Star },
    { label: 'Son Kullanılanlar', href: '/dashboard/son-kullanilanlar', icon: Clock },
    { label: 'Çöp Kutusu', href: '/dashboard/cop-kutusu', icon: Trash2 },
    { label: 'Profilim', href: '/dashboard/profil', icon: User },
    { label: 'Ayarlar', href: '/dashboard/ayarlar', icon: Settings },
    { label: 'Hakkında', href: '/dashboard/hakkinda', icon: Info },
  ];

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between h-16 px-6 border-b border-slate-100">
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-200 group-hover:scale-105 transition-transform">
            <Cloud className="w-6 h-6" />
          </div>
          <div>
            <span className="text-lg font-bold text-slate-900 tracking-tight">Mini Drive</span>
            <span className="block text-[10px] font-medium text-indigo-600 uppercase tracking-wider">
              Bulut Depolama
            </span>
          </div>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            className="md:hidden text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={clsx(
                'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                isActive
                  ? 'bg-indigo-50 text-indigo-700 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <Icon
                className={clsx(
                  'w-5 h-5 shrink-0 transition-colors',
                  isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Storage Quota Widget */}
      <div className="p-4 m-4 bg-slate-50 border border-slate-200/80 rounded-2xl">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-indigo-600" />
            <span className="text-xs font-semibold text-slate-800">Depolama Alanı</span>
          </div>
          <span className="text-xs font-bold text-slate-600">{quota.percentage}%</span>
        </div>

        <Progress value={quota.percentage} className="h-2 mb-2.5" />

        <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span>{quota.usedFormatted} kullanıldı</span>
          <span>{quota.totalFormatted}</span>
        </div>

        {quota.percentage >= 90 && (
          <p className="text-[10px] text-rose-600 font-medium mt-2">
            Kotanız dolmak üzere! Yeni dosya yükleyebilmek için çöp kutusunu boşaltın veya eski dosyalarınızı silin.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
            onClick={onClose}
          />
          <div className="relative w-72 max-w-full h-full z-10">{content}</div>
        </div>
      )}
    </>
  );
}
