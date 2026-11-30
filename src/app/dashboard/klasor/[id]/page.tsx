import React from 'react';
import { getFolder, listFolders } from '@/actions/folders';
import { listFiles } from '@/actions/files';
import { FileBrowser } from '@/components/dashboard/file-browser';
import { AlertCircle } from 'lucide-react';
import Link from 'next/link';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function FolderDetailPage({ params }: PageProps) {
  const { id: folderId } = await params;

  const folderRes = await getFolder(folderId);

  if (!folderRes.folder) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 mb-1">Klasöre Erişilemedi</h2>
        <p className="text-xs text-slate-500 max-w-sm mb-6">
          {folderRes.error || 'Bu klasör silinmiş olabilir veya görüntüleme yetkiniz bulunmuyor.'}
        </p>
        <Link
          href="/dashboard"
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-4 py-2 rounded-lg"
        >
          Ana Sayfaya Dön
        </Link>
      </div>
    );
  }

  const [subfoldersRes, filesRes] = await Promise.all([
    listFolders(folderId),
    listFiles(folderId),
  ]);

  return (
    <div className="space-y-6">
      <FileBrowser
        title={folderRes.folder.name}
        currentFolderId={folderId}
        breadcrumbs={folderRes.breadcrumbs}
        folders={subfoldersRes.folders}
        files={filesRes.files}
        userPermission={folderRes.userPermission}
        emptyMessage="Bu klasörde henüz herhangi bir alt klasör veya dosya yok."
      />
    </div>
  );
}
