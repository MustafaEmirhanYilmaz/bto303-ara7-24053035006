import React from 'react';
import { listFolders } from '@/actions/folders';
import { listFiles } from '@/actions/files';
import { searchItems } from '@/actions/extras';
import { FileBrowser } from '@/components/dashboard/file-browser';

interface PageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const { q } = await searchParams;

  if (q && q.trim()) {
    const searchRes = await searchItems(q.trim());

    return (
      <div className="space-y-6">
        <FileBrowser
          title={`"${q}" İçin Arama Sonuçları`}
          currentFolderId={null}
          breadcrumbs={[
            { id: null, name: 'Ana Sayfa' },
            { id: null, name: `Arama: ${q}` },
          ]}
          folders={searchRes.folders}
          files={searchRes.files}
          emptyMessage={`"${q}" ile eşleşen dosya veya klasör bulunamadı.`}
        />
      </div>
    );
  }

  const [folderData, fileData] = await Promise.all([
    listFolders(null),
    listFiles(null),
  ]);

  return (
    <div className="space-y-6">
      <FileBrowser
        title="Ana Sayfa"
        currentFolderId={null}
        breadcrumbs={[{ id: null, name: 'Ana Sayfa' }]}
        folders={folderData.folders}
        files={fileData.files}
        emptyMessage="Henüz kök dizinde dosya veya klasörünüz yok. 'Yeni Klasör' veya 'Dosya Yükle' butonlarını kullanarak başlayabilirsiniz."
      />
    </div>
  );
}
