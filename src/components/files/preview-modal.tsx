'use client';

import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Download, Loader2, ZoomIn, ZoomOut, AlertCircle } from 'lucide-react';
import { FileItem } from '@/types';
import { getFile, getFileDownloadUrl } from '@/actions/files';
import { formatBytes, formatDate } from '@/lib/utils/format';

interface PreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: FileItem | null;
}

export function PreviewModal({ isOpen, onClose, file }: PreviewModalProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    if (!isOpen || !file) {
      return;
    }

    const fetchPreview = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getFile(file.id);
        if (isCancelled) return;
        if (res.signedUrl) {
          setSignedUrl(res.signedUrl);
        } else {
          setError(res.error || 'Önizleme bağlantısı oluşturulamadı.');
        }
      } catch {
        if (!isCancelled) setError('Dosya önizleme yüklenemedi.');
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    fetchPreview();

    return () => {
      isCancelled = true;
    };
  }, [isOpen, file]);

  if (!file) return null;

  const isImage =
    file.mime_type.startsWith('image/') ||
    file.name.endsWith('.jpg') ||
    file.name.endsWith('.jpeg') ||
    file.name.endsWith('.png') ||
    file.name.endsWith('.webp');

  const isPdf = file.mime_type === 'application/pdf' || file.name.endsWith('.pdf');

  const handleDownload = async () => {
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
      }
    } catch {
      // Download error
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={file.name}
      description={`${formatBytes(file.size)} • ${formatDate(file.created_at)}`}
      maxWidth="4xl"
    >
      <div className="space-y-4">
        {/* Viewer Container */}
        <div className="relative min-h-[350px] max-h-[600px] flex items-center justify-center bg-slate-900 rounded-xl overflow-hidden p-4">
          {loading && (
            <div className="flex flex-col items-center gap-2 text-white">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
              <p className="text-xs text-slate-400">Önizleme hazırlanıyor...</p>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-center gap-2 text-rose-400 p-6 text-center">
              <AlertCircle className="w-8 h-8" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          {!loading && !error && signedUrl && (
            <>
              {isImage && (
                <div className="overflow-auto max-h-[500px] flex items-center justify-center">
                  <img
                    src={signedUrl}
                    alt={file.name}
                    style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
                    className="max-h-[480px] max-w-full object-contain transition-transform duration-200 rounded-md"
                  />
                </div>
              )}

              {isPdf && (
                <div className="w-full h-[520px] bg-white rounded-lg overflow-hidden">
                  <iframe
                    src={`${signedUrl}#toolbar=0`}
                    title={file.name}
                    className="w-full h-full border-0"
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Toolbar & Footer */}
        <div className="flex items-center justify-between pt-2">
          {isImage && signedUrl && !loading && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Uzaklaştır"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-500 font-medium">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Yakınlaştır"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          )}

          {!isImage && <div />}

          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={onClose}>
              Kapat
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownload}
              loading={downloading}
            >
              <Download className="w-4 h-4" />
              <span>İndir</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
