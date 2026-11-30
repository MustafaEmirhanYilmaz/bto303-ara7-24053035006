'use client';

import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Folder as FolderIcon, Home } from 'lucide-react';
import { Folder } from '@/types';
import { listFolders } from '@/actions/folders';

interface MoveModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemId: string;
  itemType: 'file' | 'folder';
  currentParentId: string | null;
  onMove: (targetParentId: string | null) => Promise<void>;
}

export function MoveModal({
  isOpen,
  onClose,
  itemId,
  itemType,
  currentParentId,
  onMove,
}: MoveModalProps) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const fetchAvailableFolders = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await listFolders(null);
        // Exclude self if itemType is folder
        const filtered = (res.folders || []).filter((f) => f.id !== itemId);
        setFolders(filtered);
      } catch (err) {
        setError('Klasör listesi alınamadı.');
      } finally {
        setLoading(false);
      }
    };
    fetchAvailableFolders();
  }, [isOpen, itemId, itemType]);

  const handleConfirm = async () => {
    if (selectedFolderId === currentParentId) {
      setError('Öğe zaten seçilen bu konumda bulunuyor.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onMove(selectedFolderId);
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Taşıma işlemi gerçekleştirilemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={itemType === 'folder' ? 'Klasörü Taşı' : 'Dosyayı Taşı'}
      description="Öğeyi taşımak istediğiniz hedef klasörü seçin."
    >
      <div className="space-y-4">
        {error && <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-lg">{error}</p>}

        <div className="max-h-60 overflow-y-auto space-y-1 border border-slate-200 rounded-lg p-2">
          {/* Root option */}
          <button
            type="button"
            onClick={() => setSelectedFolderId(null)}
            className={`w-full flex items-center justify-between p-2.5 rounded-lg text-sm text-left transition-colors ${
              selectedFolderId === null
                ? 'bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200'
                : 'hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Home className="w-4 h-4 text-indigo-600" />
              <span>Ana Sayfa (Kök Dizin)</span>
            </div>
            {selectedFolderId === null && <span className="text-xs text-indigo-600">Seçili</span>}
          </button>

          {/* Available folders */}
          {folders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => setSelectedFolderId(folder.id)}
              className={`w-full flex items-center justify-between p-2.5 rounded-lg text-sm text-left transition-colors ${
                selectedFolderId === folder.id
                  ? 'bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200'
                  : 'hover:bg-slate-50 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <FolderIcon className="w-4 h-4 text-amber-500 fill-amber-100 shrink-0" />
                <span className="truncate">{folder.name}</span>
              </div>
              {selectedFolderId === folder.id && (
                <span className="text-xs text-indigo-600 shrink-0">Seçili</span>
              )}
            </button>
          ))}

          {folders.length === 0 && !loading && (
            <p className="text-xs text-slate-400 text-center py-4">Başka klasör bulunamadı.</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            İptal
          </Button>
          <Button variant="primary" size="sm" onClick={handleConfirm} loading={submitting}>
            Buraya Taşı
          </Button>
        </div>
      </div>
    </Modal>
  );
}
