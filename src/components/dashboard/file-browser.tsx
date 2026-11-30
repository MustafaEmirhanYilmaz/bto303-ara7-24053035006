'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Folder, FileItem, BreadcrumbItem } from '@/types';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { FolderCard } from '@/components/folders/folder-card';
import { FolderRow } from '@/components/folders/folder-row';
import { FileCard } from '@/components/files/file-card';
import { FileRow } from '@/components/files/file-row';
import { NewFolderModal } from '@/components/folders/new-folder-modal';
import { UploadModal } from '@/components/files/upload-modal';
import { RenameModal } from '@/components/common/rename-modal';
import { MoveModal } from '@/components/common/move-modal';
import { ShareModal } from '@/components/sharing/share-modal';
import { ConfirmModal } from '@/components/common/confirm-modal';
import { PreviewModal } from '@/components/files/preview-modal';
import { Button } from '@/components/ui/button';
import {
  FolderPlus,
  Upload,
  FolderOpen,
  LayoutGrid,
  List,
} from 'lucide-react';
import { renameFolder, moveFolder, trashFolder } from '@/actions/folders';
import { renameFile, moveFile, trashFile } from '@/actions/files';
import { toast } from 'sonner';

interface FileBrowserProps {
  title?: string;
  currentFolderId: string | null;
  breadcrumbs: BreadcrumbItem[];
  folders: Folder[];
  files: FileItem[];
  userPermission?: 'owner' | 'editor' | 'viewer' | null;
  emptyMessage?: string;
}

export function FileBrowser({
  title,
  currentFolderId,
  breadcrumbs,
  folders,
  files,
  userPermission = 'owner',
  emptyMessage,
}: FileBrowserProps) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Modals state
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [renameTarget, setRenameTarget] = useState<{
    id: string;
    name: string;
    type: 'file' | 'folder';
  } | null>(null);

  const [moveTarget, setMoveTarget] = useState<{
    id: string;
    type: 'file' | 'folder';
    currentParentId: string | null;
  } | null>(null);

  const [shareTarget, setShareTarget] = useState<{
    id: string;
    type: 'file' | 'folder';
    name: string;
  } | null>(null);

  const [trashTarget, setTrashTarget] = useState<{
    id: string;
    type: 'file' | 'folder';
    name: string;
  } | null>(null);

  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const isOwner = userPermission === 'owner';
  const isEditor = userPermission === 'editor' || isOwner;

  // Action handlers
  const handleRename = async (newName: string) => {
    if (!renameTarget) return;
    if (renameTarget.type === 'folder') {
      const res = await renameFolder(renameTarget.id, newName);
      if (!res.success) throw new Error(res.error);
      toast.success(res.message);
    } else {
      const res = await renameFile(renameTarget.id, newName);
      if (!res.success) throw new Error(res.error);
      toast.success(res.message);
    }
    router.refresh();
  };

  const handleMove = async (targetParentId: string | null) => {
    if (!moveTarget) return;
    if (moveTarget.type === 'folder') {
      const res = await moveFolder(moveTarget.id, targetParentId);
      if (!res.success) throw new Error(res.error);
      toast.success(res.message);
    } else {
      const res = await moveFile(moveTarget.id, targetParentId);
      if (!res.success) throw new Error(res.error);
      toast.success(res.message);
    }
    router.refresh();
  };

  const handleConfirmTrash = async () => {
    if (!trashTarget) return;
    setActionLoading(true);
    try {
      if (trashTarget.type === 'folder') {
        const res = await trashFolder(trashTarget.id);
        if (!res.success) {
          toast.error(res.error || 'Klasör silinemedi.');
        } else {
          toast.success(res.message);
          setTrashTarget(null);
          router.refresh();
        }
      } else {
        const res = await trashFile(trashTarget.id);
        if (!res.success) {
          toast.error(res.error || 'Dosya silinemedi.');
        } else {
          toast.success(res.message);
          setTrashTarget(null);
          router.refresh();
        }
      }
    } finally {
      setActionLoading(false);
    }
  };

  const isEmpty = folders.length === 0 && files.length === 0;

  return (
    <div className="space-y-6">
      {/* Top Header / Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
        <div>
          {title && <h1 className="text-xl font-bold text-slate-900">{title}</h1>}
          <Breadcrumbs items={breadcrumbs} />
        </div>

        <div className="flex items-center gap-2.5">
          {/* View mode toggle */}
          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => setViewMode('grid')}
              title="Izgara Görünümü"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              title="Liste Görünümü"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {/* Action buttons (only for editor/owner) */}
          {isEditor && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setNewFolderOpen(true)}
              >
                <FolderPlus className="w-4 h-4 text-indigo-600" />
                <span>Yeni Klasör</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setUploadOpen(true)}
              >
                <Upload className="w-4 h-4" />
                <span>Dosya Yükle</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Empty State */}
      {isEmpty && (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
            <FolderOpen className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 mb-1">
            {emptyMessage || 'Bu klasör henüz boş'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mb-6">
            Dosyalarınızı sürükleyip bırakarak yükleyebilir veya yeni klasör oluşturarak organize edebilirsiniz.
          </p>
          {isEditor && (
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setNewFolderOpen(true)}
              >
                <FolderPlus className="w-4 h-4 text-indigo-600" />
                <span>Yeni Klasör</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setUploadOpen(true)}
              >
                <Upload className="w-4 h-4" />
                <span>Dosya Yükle</span>
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Folders Section */}
      {folders.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Klasörler ({folders.length})
          </h2>

          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {folders.map((folder) => (
                <FolderCard
                  key={folder.id}
                  folder={folder}
                  canEdit={isEditor}
                  canTrash={isOwner}
                  onRename={() =>
                    setRenameTarget({ id: folder.id, name: folder.name, type: 'folder' })
                  }
                  onMove={() =>
                    setMoveTarget({
                      id: folder.id,
                      type: 'folder',
                      currentParentId: folder.parent_id,
                    })
                  }
                  onShare={
                    isOwner
                      ? () =>
                          setShareTarget({
                            id: folder.id,
                            type: 'folder',
                            name: folder.name,
                          })
                      : undefined
                  }
                  onTrash={() =>
                    setTrashTarget({
                      id: folder.id,
                      type: 'folder',
                      name: folder.name,
                    })
                  }
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
              {folders.map((folder) => (
                <FolderRow
                  key={folder.id}
                  folder={folder}
                  canEdit={isEditor}
                  canTrash={isOwner}
                  onRename={() =>
                    setRenameTarget({ id: folder.id, name: folder.name, type: 'folder' })
                  }
                  onMove={() =>
                    setMoveTarget({
                      id: folder.id,
                      type: 'folder',
                      currentParentId: folder.parent_id,
                    })
                  }
                  onShare={
                    isOwner
                      ? () =>
                          setShareTarget({
                            id: folder.id,
                            type: 'folder',
                            name: folder.name,
                          })
                      : undefined
                  }
                  onTrash={() =>
                    setTrashTarget({
                      id: folder.id,
                      type: 'folder',
                      name: folder.name,
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Files Section */}
      {files.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Dosyalar ({files.length})
          </h2>

          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {files.map((file) => (
                <FileCard
                  key={file.id}
                  file={file}
                  canEdit={isEditor}
                  canTrash={isOwner}
                  canShare={isOwner}
                  onPreview={() => setPreviewFile(file)}
                  onRename={() =>
                    setRenameTarget({ id: file.id, name: file.name, type: 'file' })
                  }
                  onMove={() =>
                    setMoveTarget({
                      id: file.id,
                      type: 'file',
                      currentParentId: file.folder_id,
                    })
                  }
                  onShare={
                    isOwner
                      ? () =>
                          setShareTarget({
                            id: file.id,
                            type: 'file',
                            name: file.name,
                          })
                      : undefined
                  }
                  onTrash={() =>
                    setTrashTarget({
                      id: file.id,
                      type: 'file',
                      name: file.name,
                    })
                  }
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
              {files.map((file) => (
                <FileRow
                  key={file.id}
                  file={file}
                  canEdit={isEditor}
                  canTrash={isOwner}
                  canShare={isOwner}
                  onPreview={() => setPreviewFile(file)}
                  onRename={() =>
                    setRenameTarget({ id: file.id, name: file.name, type: 'file' })
                  }
                  onMove={() =>
                    setMoveTarget({
                      id: file.id,
                      type: 'file',
                      currentParentId: file.folder_id,
                    })
                  }
                  onShare={
                    isOwner
                      ? () =>
                          setShareTarget({
                            id: file.id,
                            type: 'file',
                            name: file.name,
                          })
                      : undefined
                  }
                  onTrash={() =>
                    setTrashTarget({
                      id: file.id,
                      type: 'file',
                      name: file.name,
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* All Shared Modals */}
      <NewFolderModal
        isOpen={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        parentId={currentFolderId}
        onSuccess={() => router.refresh()}
      />

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        folderId={currentFolderId}
        onSuccess={() => router.refresh()}
      />

      <RenameModal
        isOpen={!!renameTarget}
        onClose={() => setRenameTarget(null)}
        currentName={renameTarget?.name || ''}
        itemType={renameTarget?.type || 'file'}
        onRename={handleRename}
      />

      <MoveModal
        isOpen={!!moveTarget}
        onClose={() => setMoveTarget(null)}
        itemId={moveTarget?.id || ''}
        itemType={moveTarget?.type || 'file'}
        currentParentId={moveTarget?.currentParentId || null}
        onMove={handleMove}
      />

      {shareTarget && (
        <ShareModal
          isOpen={!!shareTarget}
          onClose={() => setShareTarget(null)}
          itemId={shareTarget.id}
          itemType={shareTarget.type}
          itemName={shareTarget.name}
        />
      )}

      <ConfirmModal
        isOpen={!!trashTarget}
        onClose={() => setTrashTarget(null)}
        onConfirm={handleConfirmTrash}
        title={`${trashTarget?.type === 'folder' ? 'Klasörü' : 'Dosyayı'} Çöpe Taşı`}
        message={`"${trashTarget?.name}" adlı ${
          trashTarget?.type === 'folder' ? 'klasör ve altındaki tüm öğeler' : 'dosya'
        } çöp kutusuna taşınacak. İstediğiniz zaman çöp kutusundan geri yükleyebilirsiniz.`}
        confirmText="Çöpe Taşı"
        variant="danger"
        loading={actionLoading}
      />

      <PreviewModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        file={previewFile}
      />
    </div>
  );
}
