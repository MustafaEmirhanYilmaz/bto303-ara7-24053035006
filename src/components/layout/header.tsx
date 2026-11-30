'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Menu,
  Search,
  Upload,
  User as UserIcon,
  LogOut,
  FolderPlus,
  LayoutGrid,
  List,
} from 'lucide-react';
import { Profile } from '@/types';
import { Button } from '@/components/ui/button';
import { logoutUser } from '@/actions/auth';

interface HeaderProps {
  user: Profile | null;
  onOpenMobileMenu?: () => void;
  onNewFolderClick?: () => void;
  onUploadClick?: () => void;
  viewMode?: 'grid' | 'list';
  onViewModeChange?: (mode: 'grid' | 'list') => void;
  canUpload?: boolean;
}

export function Header({
  user,
  onOpenMobileMenu,
  onNewFolderClick,
  onUploadClick,
  viewMode = 'grid',
  onViewModeChange,
  canUpload = true,
}: HeaderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchVal, setSearchVal] = useState(searchParams.get('q') || '');
  const [profileOpen, setProfileOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchVal.trim()) {
      router.push(`/dashboard?q=${encodeURIComponent(searchVal.trim())}`);
    } else {
      router.push('/dashboard');
    }
  };

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-8 bg-white/90 backdrop-blur-md border-b border-slate-200">
      {/* Left: Mobile Toggle & Search */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          onClick={onOpenMobileMenu}
          className="md:hidden p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>

        <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchVal}
            onChange={(e) => setSearchVal(e.target.value)}
            placeholder="Dosya ve klasörlerde ara..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-100/80 hover:bg-slate-100 focus:bg-white text-slate-800 placeholder-slate-400 rounded-xl border border-transparent focus:border-indigo-500 focus:outline-none transition-all"
          />
        </form>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-3">
        {/* Grid/List Toggle */}
        {onViewModeChange && (
          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => onViewModeChange('grid')}
              title="Izgara Görünümü"
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => onViewModeChange('list')}
              title="Liste Görünümü"
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Action Buttons */}
        {canUpload && (
          <>
            {onNewFolderClick && (
              <Button
                variant="outline"
                size="sm"
                onClick={onNewFolderClick}
                className="hidden sm:inline-flex"
              >
                <FolderPlus className="w-4 h-4 text-indigo-600" />
                <span>Yeni Klasör</span>
              </Button>
            )}

            {onUploadClick && (
              <Button size="sm" onClick={onUploadClick} className="shadow-xs">
                <Upload className="w-4 h-4" />
                <span>Dosya Yükle</span>
              </Button>
            )}
          </>
        )}

        {/* Profile Avatar & Dropdown */}
        <div className="relative">
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-linear-to-tr from-indigo-600 to-indigo-400 text-white font-semibold flex items-center justify-center text-sm shadow-xs">
              {user?.full_name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="hidden lg:block text-left">
              <p className="text-xs font-semibold text-slate-800 truncate max-w-[120px]">
                {user?.full_name || 'Kullanıcı'}
              </p>
              <p className="text-[10px] text-slate-400 truncate max-w-[120px]">
                {user?.email}
              </p>
            </div>
          </button>

          {profileOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setProfileOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50 animate-scale-in">
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {user?.full_name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                </div>

                <Link
                  href="/dashboard/profil"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <UserIcon className="w-4 h-4 text-slate-400" />
                  <span>Profil Bilgileri</span>
                </Link>

                <form action={logoutUser} className="border-t border-slate-100 mt-1">
                  <button
                    type="submit"
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Çıkış Yap</span>
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
