import React from 'react';
import { listSharedWithMe } from '@/actions/sharing';
import { FileCard } from '@/components/files/file-card';
import { Users, Shield, ShieldCheck, FolderOpen } from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils/format';

export default async function SharedWithMePage() {
  const sharedData = await listSharedWithMe();

  const isEmpty = sharedData.folders.length === 0 && sharedData.files.length === 0;

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Benimle Paylaşılanlar</h1>
            <p className="text-xs text-slate-500">
              Diğer kullanıcıların sizinle paylaştığı dosya ve klasörler
            </p>
          </div>
        </div>
      </div>

      {isEmpty && (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 mb-1">
            Henüz sizinle paylaşılan bir öğe yok
          </h3>
          <p className="text-xs text-slate-500 max-w-sm">
            Başka bir kullanıcı sizin e-posta adresinizle bir dosya veya klasör paylaştığında burada listelenecektir.
          </p>
        </div>
      )}

      {/* Shared Folders */}
      {sharedData.folders.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Paylaşılan Klasörler ({sharedData.folders.length})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {sharedData.folders.map((folder) => {
              const isEditor = folder.shareInfo?.permission === 'editor';
              return (
                <div
                  key={folder.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <Link href={`/dashboard/klasor/${folder.id}`} className="block">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center">
                        <FolderOpen className="w-6 h-6 fill-amber-100" />
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                          isEditor
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {isEditor ? <ShieldCheck className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                        <span>{isEditor ? 'Düzenleyici' : 'Görüntüleyici'}</span>
                      </span>
                    </div>

                    <h4 className="text-sm font-semibold text-slate-800 truncate mb-1">
                      {folder.name}
                    </h4>
                  </Link>

                  <div className="text-[11px] text-slate-400 mt-3 pt-2 border-t border-slate-50">
                    <p className="truncate">
                      Paylaşan: <span className="text-slate-600 font-medium">{folder.owner?.full_name || 'Bilinmeyen'}</span>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {formatDate(folder.shareInfo?.created_at)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Shared Files */}
      {sharedData.files.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Paylaşılan Dosyalar ({sharedData.files.length})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {sharedData.files.map((file) => {
              const isEditor = file.shareInfo?.permission === 'editor';
              return (
                <div
                  key={file.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <FileCard
                    file={file}
                    canEdit={isEditor}
                    canTrash={false} // shared users can never delete
                    canShare={false} // shared users cannot share
                    onPreview={() => {}}
                  />
                  <div className="text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-50 flex items-center justify-between">
                    <span className="truncate">
                      Sahip: {file.owner?.full_name || 'Bilinmeyen'}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        isEditor ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isEditor ? 'Düzenleyici' : 'Görüntüleyici'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
