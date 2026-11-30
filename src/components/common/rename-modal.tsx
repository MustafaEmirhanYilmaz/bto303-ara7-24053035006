'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

interface RenameModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentName: string;
  itemType: 'file' | 'folder';
  onRename: (newName: string) => Promise<void>;
}

export function RenameModal({
  isOpen,
  onClose,
  currentName,
  itemType,
  onRename,
}: RenameModalProps) {
  const [name, setName] = useState(currentName);
  const [prevCurrentName, setPrevCurrentName] = useState(currentName);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Synchronize state during render when prop changes (React recommended pattern)
  if (currentName !== prevCurrentName) {
    setPrevCurrentName(currentName);
    setName(currentName);
    setError(null);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('İsim alanı boş bırakılamaz.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onRename(name.trim());
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Yeniden adlandırma işlemi başarısız oldu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={itemType === 'folder' ? 'Klasörü Yeniden Adlandır' : 'Dosyayı Yeniden Adlandır'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Yeni İsim
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-indigo-600 focus:outline-none transition-colors"
            placeholder={itemType === 'folder' ? 'Klasör adı' : 'Dosya adı'}
            autoFocus
          />
          {error && <p className="text-xs text-rose-600 mt-1.5">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
            İptal
          </Button>
          <Button variant="primary" size="sm" type="submit" loading={loading}>
            Kaydet
          </Button>
        </div>
      </form>
    </Modal>
  );
}
