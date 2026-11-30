import React from 'react';
import { listRecentItems } from '@/actions/extras';
import { Clock, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { formatDate, formatBytes } from '@/lib/utils/format';
import { FileIcon } from '@/components/files/file-icon';

export default async function RecentPage() {
  const { activities } = await listRecentItems();

  const getActionLabel = (action: string) => {
    switch (action) {
      case 'upload_file':
        return 'Yüklendi';
      case 'download_file':
        return 'İndirildi';
      case 'create_folder':
        return 'Klasör oluşturuldu';
      case 'rename_file':
      case 'rename_folder':
        return 'Yeniden adlandırıldı';
      case 'move_file':
      case 'move_folder':
        return 'Taşındı';
      default:
        return 'İşlem yapıldı';
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b border-slate-100 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <Clock className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Son Kullanılanlar</h1>
          <p className="text-xs text-slate-500">
            Son eriştiğiniz ve işlem yaptığınız dosyalar
          </p>
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
            <Clock className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 mb-1">
            Henüz bir aktivite geçmişi bulunmuyor
          </h3>
          <p className="text-xs text-slate-500 max-w-sm">
            Dosya yüklediğinizde veya üzerinde işlem yaptığınızda burada görüntülenecektir.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs divide-y divide-slate-100">
          {activities.map((act) => {
            const isFolder = act.item_type === 'folder';
            const name = act.folder?.name || act.file?.name || act.item_name || 'Öğe';
            const href = isFolder
              ? `/dashboard/klasor/${act.item_id}`
              : act.file?.folder_id
              ? `/dashboard/klasor/${act.file.folder_id}`
              : '/dashboard';

            return (
              <div
                key={act.id}
                className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <FileIcon
                    isFolder={isFolder}
                    mimeType={act.file?.mime_type}
                    fileName={act.file?.name}
                    className="w-8 h-8 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate" title={name}>
                      {name}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {getActionLabel(act.action)} • {formatDate(act.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  {act.file && (
                    <span className="text-xs text-slate-400 font-medium">
                      {formatBytes(act.file.size)}
                    </span>
                  )}
                  <Link
                    href={href}
                    className="p-2 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 transition-colors"
                    title="Konuma Git"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
