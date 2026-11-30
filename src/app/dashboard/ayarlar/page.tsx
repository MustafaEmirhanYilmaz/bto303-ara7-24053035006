import React from 'react';
import { getStorageQuota } from '@/actions/profile';
import { Settings, Shield, HardDrive } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default async function SettingsPage() {
  const quota = await getStorageQuota();

  return (
    <div className="max-w-4xl space-y-6">
      <div className="pb-3 border-b border-slate-100 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Uygulama Ayarları</h1>
          <p className="text-xs text-slate-500">
            Güvenlik, depolama ve hesap tercihleriniz
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Güvenlik ve Oturum</h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Oturumunuz güvenli HttpOnly çerezler ile korunmaktadır. Yetkisiz erişim denemeleri sunucu tarafında anında reddedilir.
          </p>

          <div className="pt-2">
            <Link href="/dashboard/profil">
              <Button variant="outline" size="sm">
                Profil Bilgilerini Yönet
              </Button>
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Depolama Sınırları</h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Mini Drive üzerinde her kullanıcı için 20 MB depolama alanı ve dosya başına 3 MB yükleme sınırı tanımlanmıştır.
          </p>

          <div className="p-3 bg-slate-50 rounded-xl text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Kullanılan Alan:</span>
              <span className="font-semibold text-slate-800">{quota.usedFormatted}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Kalan Alan:</span>
              <span className="font-semibold text-slate-800">
                {(quota.remainingBytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
