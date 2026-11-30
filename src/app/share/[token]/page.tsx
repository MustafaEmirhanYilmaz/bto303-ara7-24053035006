import React from 'react';
import { getPublicItem } from '@/actions/extras';
import { FileIcon } from '@/components/files/file-icon';
import { Download, Cloud, ShieldCheck, AlertCircle, Folder } from 'lucide-react';
import { formatBytes } from '@/lib/utils/format';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function PublicSharePage({ params }: PageProps) {
  const { token } = await params;
  const res = await getPublicItem(token);

  if (res.error || !res.link) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 max-w-md w-full text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 mb-2">Erişim Reddedildi</h2>
          <p className="text-xs text-slate-500 leading-relaxed mb-6">
            {res.error || 'Bu paylaşım bağlantısı geçersiz veya süresi dolmuş.'}
          </p>
          <Link
            href="/giris"
            className="inline-flex items-center justify-center text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-4 py-2.5 rounded-xl w-full"
          >
            Mini Drive Giriş Sayfasına Git
          </Link>
        </div>
      </div>
    );
  }

  const isFile = res.link.item_type === 'file' && res.file;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Public Header */}
      <header className="h-16 px-6 bg-white border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 text-base">Mini Drive</span>
            <span className="text-[10px] text-slate-400 block font-medium">Genel Paylaşım</span>
          </div>
        </div>

        <Link
          href="/giris"
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-3.5 py-1.5 rounded-lg"
        >
          Giriş Yap
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-10 flex flex-col items-center justify-center">
        {isFile && (
          <div className="w-full bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <FileIcon
                  mimeType={res.file!.mime_type}
                  fileName={res.file!.name}
                  className="w-12 h-12 shrink-0"
                />
                <div>
                  <h1 className="text-lg font-bold text-slate-900">{res.file!.name}</h1>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {formatBytes(res.file!.size)} • Paylaşan: {res.file!.owner?.full_name || 'Kullanıcı'}
                  </p>
                </div>
              </div>

              {res.downloadUrl && (
                <a
                  href={res.downloadUrl}
                  download={res.file!.original_name || res.file!.name}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Dosyayı İndir</span>
                </a>
              )}
            </div>

            {/* In-page Preview */}
            <div className="bg-slate-900 rounded-xl overflow-hidden min-h-[300px] max-h-[500px] flex items-center justify-center p-4">
              {res.previewUrl && res.file!.mime_type.startsWith('image/') && (
                <img
                  src={res.previewUrl}
                  alt={res.file!.name}
                  className="max-h-[460px] max-w-full object-contain rounded-md"
                />
              )}

              {res.previewUrl && res.file!.mime_type === 'application/pdf' && (
                <iframe
                  src={`${res.previewUrl}#toolbar=0`}
                  title={res.file!.name}
                  className="w-full h-[460px] bg-white rounded-lg border-0"
                />
              )}
            </div>

            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Bu dosya Mini Drive üzerinden salt okunur olarak paylaşılmıştır.
              </span>
            </div>
          </div>
        )}

        {!isFile && res.folder && (
          <div className="w-full bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
                <Folder className="w-7 h-7 fill-amber-100" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">{res.folder.name}</h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Paylaşılan Klasör • Sahip: {res.folder.owner?.full_name || 'Kullanıcı'}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Klasör İçeriği
              </h3>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {res.subfolders?.map((sub) => (
                  <div key={sub.id} className="flex items-center gap-3 p-3 text-sm">
                    <Folder className="w-5 h-5 text-amber-500 fill-amber-100" />
                    <span className="font-semibold text-slate-800">{sub.name}</span>
                  </div>
                ))}

                {res.files?.map((f) => (
                  <div key={f.id} className="flex items-center justify-between p-3 text-sm">
                    <div className="flex items-center gap-3 truncate">
                      <FileIcon
                        mimeType={f.mime_type}
                        fileName={f.name}
                        className="w-5 h-5"
                      />
                      <span className="text-slate-800 font-medium truncate">{f.name}</span>
                    </div>
                    <span className="text-xs text-slate-400">{formatBytes(f.size)}</span>
                  </div>
                ))}

                {res.subfolders?.length === 0 && res.files?.length === 0 && (
                  <p className="p-6 text-center text-xs text-slate-400">
                    Klasörün içi boş.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200">
        Mini Drive • Gazi Üniversitesi BTÖ-303
      </footer>
    </div>
  );
}
