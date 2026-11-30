'use client';

import React, { useState, useRef } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { UploadCloud, File, AlertCircle, X } from 'lucide-react';
import { uploadFile } from '@/actions/files';
import {
  MAX_FILE_SIZE_BYTES,
  validateUploadedFile,
  ALLOWED_EXTENSIONS,
} from '@/lib/validation/file';
import { formatBytes } from '@/lib/utils/format';
import { toast } from 'sonner';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  folderId: string | null;
  onSuccess?: () => void;
}

export function UploadModal({
  isOpen,
  onClose,
  folderId,
  onSuccess,
}: UploadModalProps) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setSelectedFile(null);
    setUploading(false);
    setProgress(0);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (uploading) return;
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    setError(null);

    // Quick client-side size check
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError(`Dosya boyutu 3 MB sınırını aşıyor (${(file.size / (1024 * 1024)).toFixed(2)} MB).`);
      setSelectedFile(null);
      return;
    }

    // Client-side magic bytes validation
    const val = await validateUploadedFile(file);
    if (!val.valid) {
      setError(val.error || 'Geçersiz dosya türü veya güvenlik uyarısı.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError(null);
    setProgress(20);

    const formData = new FormData();
    formData.append('file', selectedFile);
    if (folderId) {
      formData.append('folderId', folderId);
    }

    // Simulate realistic progress interval
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 85) {
          clearInterval(interval);
          return 85;
        }
        return prev + 15;
      });
    }, 150);

    try {
      const res = await uploadFile(formData);
      clearInterval(interval);

      if (!res.success) {
        setProgress(0);
        setError(res.error || 'Dosya yükleme başarısız oldu.');
      } else {
        setProgress(100);
        toast.success(res.message || 'Dosya başarıyla yüklendi.');
        setTimeout(() => {
          handleClose();
          if (onSuccess) onSuccess();
        }, 400);
      }
    } catch (err) {
      clearInterval(interval);
      setProgress(0);
      setError((err as Error).message || 'Sunucu bağlantı hatası.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Dosya Yükle"
      description="Desteklenen formatlar: JPG, PNG, WEBP, PDF (Maks. 3 MB)"
    >
      <div className="space-y-4">
        {/* Drag & Drop Area */}
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
            dragActive
              ? 'border-indigo-600 bg-indigo-50/50 scale-[1.01]'
              : 'border-slate-300 hover:border-indigo-400 bg-slate-50/50 hover:bg-slate-50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_EXTENSIONS.join(',')}
            onChange={handleFileChange}
            className="hidden"
            disabled={uploading}
          />

          <div className="flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              Dosyanızı buraya sürükleyin veya <span className="text-indigo-600 hover:underline">seçin</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">
              JPG, PNG, WEBP veya PDF (Dosya başına maks. 3 MB)
            </p>
          </div>
        </div>

        {/* Selected File Details */}
        {selectedFile && (
          <div className="flex items-center justify-between p-3 bg-slate-100 rounded-lg">
            <div className="flex items-center gap-3 truncate">
              <File className="w-5 h-5 text-indigo-600 shrink-0" />
              <div className="truncate">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-slate-500">
                  {formatBytes(selectedFile.size)}
                </p>
              </div>
            </div>
            {!uploading && (
              <button
                onClick={() => setSelectedFile(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Progress Bar */}
        {uploading && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
              <span>Yükleniyor...</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} />
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleClose}
            disabled={uploading}
          >
            İptal
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleUpload}
            disabled={!selectedFile || uploading}
            loading={uploading}
          >
            Yüklemeyi Başlat
          </Button>
        </div>
      </div>
    </Modal>
  );
}
