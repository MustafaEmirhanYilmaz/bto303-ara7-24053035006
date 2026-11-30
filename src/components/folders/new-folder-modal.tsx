'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { FolderPlus } from 'lucide-react';
import { createFolder } from '@/actions/folders';
import { toast } from 'sonner';

interface NewFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
  parentId: string | null;
  onSuccess?: () => void;
}

export function NewFolderModal({
  isOpen,
  onClose,
  parentId,
  onSuccess,
}: NewFolderModalProps) {
  const [folderName, setFolderName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) {
      setError('Klasör adı boş olamaz.');
      return;
    }

    setLoading(true);
    setError(null);

    const res = await createFolder(folderName.trim(), parentId);
    setLoading(false);

    if (!res.success) {
      setError(res.error || 'Klasör oluşturulamadı.');
    } else {
      toast.success(res.message || 'Klasör başarıyla oluşturuldu.');
      setFolderName('');
      onClose();
      if (onSuccess) onSuccess();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Yeni Klasör Oluştur"
      description="Dosyalarınızı organize etmek için yeni bir klasör ekleyin."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Klasör Adı
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <FolderPlus className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Örn: Ders Notları"
              className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-indigo-600 focus:outline-none transition-colors"
              autoFocus
            />
          </div>
          {error && <p className="text-xs text-rose-600 mt-1.5">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
            İptal
          </Button>
          <Button variant="primary" size="sm" type="submit" loading={loading}>
            Oluştur
          </Button>
        </div>
      </form>
    </Modal>
  );
}
