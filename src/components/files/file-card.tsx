'use client';

import React, { useState } from 'react';
import {
  MoreVertical,
  Star,
  Eye,
  Download,
  Edit2,
  FolderInput,
  Share2,
  Trash2,
} from 'lucide-react';
import { FileItem } from '@/types';
import { FileIcon } from './file-icon';
import { formatBytes, formatDate } from '@/lib/utils/format';
import { toggleStar } from '@/actions/extras';
import { getFileDownloadUrl } from '@/actions/files';
import { toast } from 'sonner';

interface FileCardProps {
  file: FileItem;
  canEdit?: boolean;
  canTrash?: boolean;
  canShare?: boolean;
  onPreview: () => void;
  onRename?: () => void;
  onMove?: () => void;
  onShare?: () => void;
  onTrash?: () => void;
}

export function FileCard({
  file,
  canEdit = true,
  canTrash = true,
  canShare = true,
  onPreview,
  onRename,
  onMove,
  onShare,
  onTrash,
}: FileCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isStarred, setIsStarred] = useState(file.is_starred);
  const [downloading, setDownloading] = useState(false);

  const handleToggleStar = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nextVal = !isStarred;
    setIsStarred(nextVal);
    const res = await toggleStar('file', file.id, nextVal);
    if (!res.success) {
      setIsStarred(!nextVal);
      toast.error(res.error || 'Yıldız eklenemedi.');
    } else {
      toast.success(res.message);
    }
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuOpen(false);
    setDownloading(true);
    try {
      const res = await getFileDownloadUrl(file.id);
      if (res.downloadUrl) {
        const a = document.createElement('a');
        a.href = res.downloadUrl;
        a.download = res.fileName || file.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        toast.error(res.error || 'İndirme bağlantısı alınamadı.');
      }
    } catch {
      toast.error('İndirme işlemi başarısız.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="relative group bg-white border border-slate-200/80 hover:border-indigo-300 rounded-xl p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div
            onClick={onPreview}
            className="cursor-pointer group-hover:scale-105 transition-transform"
          >
            <FileIcon
              mimeType={file.mime_type}
              fileName={file.name}
              className="w-10 h-10"
            />
          </div>

          <div className="flex items-center gap-1">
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
        </div>

        {/* File name & clickable preview */}
        <div onClick={onPreview} className="cursor-pointer">
          <h4
            className="text-sm font-semibold text-slate-800 truncate mb-1 hover:text-indigo-600 transition-colors"
            title={file.name}
          >
            {file.name}
          </h4>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-3 pt-2 border-t border-slate-50">
        <span>{formatBytes(file.size)}</span>
        <span>{formatDate(file.created_at)}</span>
      </div>

      {/* Dropdown Menu */}
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-3 top-12 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-40 animate-scale-in text-xs">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onPreview();
              }}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors text-left"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span>Önizle</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors text-left"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>{downloading ? 'İndiriliyor...' : 'İndir'}</span>
            </button>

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

            {canShare && onShare && (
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
