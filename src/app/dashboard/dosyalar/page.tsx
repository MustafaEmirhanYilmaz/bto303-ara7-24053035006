import React from 'react';
import { listFiles } from '@/actions/files';
import { FileBrowser } from '@/components/dashboard/file-browser';

export default async function MyFilesPage() {
  const fileData = await listFiles(null);

  return (
    <div className="space-y-6">
      <FileBrowser
        title="Dosyalarım"
        currentFolderId={null}
        breadcrumbs={[
          { id: null, name: 'Ana Sayfa' },
          { id: null, name: 'Dosyalarım' },
        ]}
        folders={[]}
        files={fileData.files}
        emptyMessage="Henüz yüklenmiş bir dosyanız bulunmuyor."
      />
    </div>
  );
}
