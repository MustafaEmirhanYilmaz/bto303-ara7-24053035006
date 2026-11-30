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

interface FolderCardProps {
  folder: Folder;
  canEdit?: boolean;
  canTrash?: boolean;
  onRename?: () => void;
  onMove?: () => void;
  onShare?: () => void;
  onTrash?: () => void;
}

export function FolderCard({
  folder,
  canEdit = true,
  canTrash = true,
  onRename,
  onMove,
  onShare,
  onTrash,
}: FolderCardProps) {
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
    <div className="relative group bg-white border border-slate-200/80 hover:border-indigo-300 rounded-xl p-4 shadow-2xs hover:shadow-md transition-all">
      <Link href={`/dashboard/klasor/${folder.id}`} className="block">
        <div className="flex items-center justify-between mb-3">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center group-hover:scale-105 transition-transform">
            <FolderIcon className="w-6 h-6 fill-amber-100" />
          </div>

          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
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
              onClick={(e) => {
                e.preventDefault();
                setMenuOpen(!menuOpen);
              }}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>
        </div>

        <h4 className="text-sm font-semibold text-slate-800 truncate mb-1" title={folder.name}>
          {folder.name}
        </h4>

        <p className="text-[11px] text-slate-400">
          {formatDate(folder.created_at)}
        </p>
      </Link>

      {/* Dropdown Menu */}
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-3 top-12 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-40 animate-scale-in text-xs">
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
