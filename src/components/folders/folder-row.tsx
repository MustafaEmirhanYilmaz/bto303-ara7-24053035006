'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Folder as FolderIcon,
  MoreVertical,
  Star,
  Edit2,
  FolderInput,
  Share2,
  Trash2,
} from 'lucide-react';
import { Folder } from '@/types';
import { formatDate } from '@/lib/utils/format';
import { toggleStar } from '@/actions/extras';
import { toast } from 'sonner';

interface FolderRowProps {
  folder: Folder;
  canEdit?: boolean;
  canTrash?: boolean;
  onRename?: () => void;
  onMove?: () => void;
  onShare?: () => void;
  onTrash?: () => void;
}

export function FolderRow({
  folder,
  canEdit = true,
  canTrash = true,
  onRename,
  onMove,
  onShare,
  onTrash,
}: FolderRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isStarred, setIsStarred] = useState(folder.is_starred);

  const handleToggleStar = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nextVal = !isStarred;
    setIsStarred(nextVal);
    const res = await toggleStar('folder', folder.id, nextVal);
    if (!res.success) {
      setIsStarred(!nextVal);
      toast.error(res.error || 'Yıldız eklenemedi.');
    } else {
      toast.success(res.message);
    }
  };

  return (
    <div className="relative group flex items-center justify-between px-4 py-3 bg-white hover:bg-slate-50 border-b border-slate-100 transition-colors">
      <Link
        href={`/dashboard/klasor/${folder.id}`}
        className="flex items-center gap-3.5 flex-1 min-w-0"
      >
        <FolderIcon className="w-5 h-5 text-amber-500 fill-amber-100 shrink-0" />
        <span className="text-sm font-semibold text-slate-800 truncate" title={folder.name}>
          {folder.name}
        </span>
      </Link>

      <div className="flex items-center gap-4 shrink-0 text-xs text-slate-400">
        <span className="hidden sm:inline-block w-36 text-right">
          {formatDate(folder.created_at)}
        </span>

        <button
          onClick={handleToggleStar}
          className={`p-1.5 rounded-lg transition-colors ${
            isStarred
              ? 'text-amber-500'
              : 'text-slate-300 hover:text-amber-500 opacity-0 group-hover:opacity-100'
          }`}
          title={isStarred ? 'Yıldızı Kaldır' : 'Yıldız Ekle'}
        >
          <Star className={`w-4 h-4 ${isStarred ? 'fill-amber-400' : ''}`} />
        </button>

        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {/* Dropdown Menu */}
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-4 top-10 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-40 animate-scale-in text-xs">
            {canEdit && onRename && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onRename();
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors text-left"
              >
                <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Yeniden Adlandır</span>
              </button>
            )}

            {canEdit && onMove && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onMove();
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors text-left"
              >
                <FolderInput className="w-3.5 h-3.5 text-slate-400" />
                <span>Taşı</span>
              </button>
            )}

            {onShare && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onShare();
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors text-left"
              >
                <Share2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Paylaş</span>
              </button>
            )}

            {canTrash && onTrash && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onTrash();
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-rose-600 hover:bg-rose-50 transition-colors text-left border-t border-slate-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Çöpe Taşı</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
