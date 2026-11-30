'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Folder, FileItem } from '@/types';
import { Button } from '@/components/ui/button';
import { ConfirmModal } from '@/components/common/confirm-modal';
import { FileIcon } from '@/components/files/file-icon';
import { formatBytes, formatDate } from '@/lib/utils/format';
import { restoreItem, permanentlyDeleteItem, emptyTrash } from '@/actions/trash';
import {
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';

interface TrashBrowserProps {
  folders: Folder[];
  files: FileItem[];
}

export function TrashBrowser({ folders, files }: TrashBrowserProps) {
  const router = useRouter();
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    type: 'file' | 'folder';
    name: string;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const handleRestore = async (type: 'file' | 'folder', id: string) => {
    setActionLoading(true);
    try {
      const res = await restoreItem(type, id);
      if (!res.success) {
        toast.error(res.error || 'Geri yüklenemedi.');
      } else {
        toast.success(res.message);
        router.refresh();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      const res = await permanentlyDeleteItem(deleteTarget.type, deleteTarget.id);
      if (!res.success) {
        toast.error(res.error || 'Kalıcı silme işlemi başarısız.');
      } else {
        toast.success(res.message);
        setDeleteTarget(null);
        router.refresh();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleEmptyTrash = async () => {
    setActionLoading(true);
    try {
      const res = await emptyTrash();
      if (!res.success) {
        toast.error(res.error || 'Çöp kutusu boşaltılamadı.');
      } else {
        toast.success(res.message);
        setEmptyTrashOpen(false);
        router.refresh();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const isEmpty = folders.length === 0 && files.length === 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Çöp Kutusu</h1>
            <p className="text-xs text-slate-500">
              Silinen öğeler kalıcı olarak silinene kadar depolama kotanızı kullanmaya devam eder
            </p>
          </div>
        </div>

        {!isEmpty && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => setEmptyTrashOpen(true)}
            loading={actionLoading}
          >
            <Trash2 className="w-4 h-4" />
            <span>Çöp Kutusunu Boşalt</span>
          </Button>
        )}
      </div>

      {/* Empty State */}
      {isEmpty && (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <div className="w-16 h-16 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mb-4">
            <Trash2 className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 mb-1">Çöp kutusu boş</h3>
          <p className="text-xs text-slate-500 max-w-sm">
            Silinen dosya ve klasörleriniz burada listelenir.
          </p>
        </div>
      )}

      {/* Content list */}
      {!isEmpty && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs divide-y divide-slate-100">
          {/* Table Header */}
          <div className="grid grid-cols-12 px-5 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider bg-slate-50/50">
            <div className="col-span-6 sm:col-span-5">Öğe Adı</div>
            <div className="col-span-3 hidden sm:block">Silinme Tarihi</div>
            <div className="col-span-2 hidden sm:block">Boyut</div>
            <div className="col-span-6 sm:col-span-2 text-right">İşlemler</div>
          </div>

          {/* Deleted Folders */}
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="grid grid-cols-12 px-5 py-3.5 items-center hover:bg-slate-50 transition-colors text-sm"
            >
              <div className="col-span-6 sm:col-span-5 flex items-center gap-3 truncate">
                <FileIcon isFolder className="w-6 h-6 shrink-0" />
                <span className="font-semibold text-slate-800 truncate" title={folder.name}>
                  {folder.name}
                </span>
              </div>

              <div className="col-span-3 hidden sm:block text-xs text-slate-400">
                {formatDate(folder.deleted_at)}
              </div>

              <div className="col-span-2 hidden sm:block text-xs text-slate-400">
                Klasör
              </div>

              <div className="col-span-6 sm:col-span-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleRestore('folder', folder.id)}
                  className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                  title="Geri Yükle"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({ id: folder.id, type: 'folder', name: folder.name })
                  }
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Kalıcı Olarak Sil"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {/* Deleted Files */}
          {files.map((file) => (
            <div
              key={file.id}
              className="grid grid-cols-12 px-5 py-3.5 items-center hover:bg-slate-50 transition-colors text-sm"
            >
              <div className="col-span-6 sm:col-span-5 flex items-center gap-3 truncate">
                <FileIcon
                  mimeType={file.mime_type}
                  fileName={file.name}
                  className="w-6 h-6 shrink-0"
                />
                <span className="font-medium text-slate-800 truncate" title={file.name}>
                  {file.name}
                </span>
              </div>

              <div className="col-span-3 hidden sm:block text-xs text-slate-400">
                {formatDate(file.deleted_at)}
              </div>

              <div className="col-span-2 hidden sm:block text-xs text-slate-500 font-medium">
                {formatBytes(file.size)}
              </div>

              <div className="col-span-6 sm:col-span-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleRestore('file', file.id)}
                  className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                  title="Geri Yükle"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({ id: file.id, type: 'file', name: file.name })
                  }
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Kalıcı Olarak Sil"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirmation Modal for Single Permanent Delete */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handlePermanentDelete}
        title="Kalıcı Olarak Silinsin mi?"
        message={`"${deleteTarget?.name}" adlı ${
          deleteTarget?.type === 'folder' ? 'klasör ve altındaki tüm dosyalar' : 'dosya'
        } sunucudan ve depolama alanından kalıcı olarak silinecek. Bu işlem geri alınamaz!`}
        confirmText="Kalıcı Olarak Sil"
        variant="danger"
        loading={actionLoading}
      />

      {/* Confirmation Modal for Empty Trash */}
      <ConfirmModal
        isOpen={emptyTrashOpen}
        onClose={() => setEmptyTrashOpen(false)}
        onConfirm={handleEmptyTrash}
        title="Çöp Kutusu Boşaltılsın mı?"
        message="Çöp kutusundaki tüm dosya ve klasörler kalıcı olarak silinecektir. Depolama kotanız güncellenecektir. Bu işlem geri alınamaz!"
        confirmText="Tümünü Kalıcı Sil"
        variant="danger"
        loading={actionLoading}
      />
    </div>
  );
}
