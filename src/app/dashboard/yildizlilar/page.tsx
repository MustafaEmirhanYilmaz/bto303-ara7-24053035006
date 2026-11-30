import React from 'react';
import { listStarredItems } from '@/actions/extras';
import { FileBrowser } from '@/components/dashboard/file-browser';
import { Star } from 'lucide-react';

export default async function StarredPage() {
  const starredData = await listStarredItems();

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b border-slate-100 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
          <Star className="w-5 h-5 fill-amber-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Yıldızlılar</h1>
          <p className="text-xs text-slate-500">
            Hızlı erişim için yıldız eklediğiniz dosya ve klasörler
          </p>
        </div>
      </div>

      <FileBrowser
        currentFolderId={null}
        breadcrumbs={[
          { id: null, name: 'Ana Sayfa' },
          { id: null, name: 'Yıldızlılar' },
        ]}
        folders={starredData.folders}
        files={starredData.files}
        emptyMessage="Henüz hiçbir dosya veya klasöre yıldız eklemediniz."
      />
    </div>
  );
}
