'use client';

import React, { useState } from 'react';
import { Profile, StorageQuota } from '@/types';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ConfirmModal } from '@/components/common/confirm-modal';
import { updateProfile, deleteAccount } from '@/actions/profile';
import {
  User,
  Mail,
  Calendar,
  HardDrive,
  ShieldAlert,
  Edit2,
  Check,
} from 'lucide-react';
import { formatDate } from '@/lib/utils/format';
import { toast } from 'sonner';

interface ProfileManagerProps {
  profile: Profile;
  quota: StorageQuota;
}

export function ProfileManager({ profile, quota }: ProfileManagerProps) {
  const [fullName, setFullName] = useState(profile.full_name);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error('İsim alanı boş bırakılamaz.');
      return;
    }
    setSaving(true);
    const res = await updateProfile(fullName.trim());
    setSaving(false);
    if (!res.success) {
      toast.error(res.error || 'Profil güncellenemedi.');
    } else {
      toast.success(res.message || 'Profil güncellendi.');
      setIsEditing(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await deleteAccount();
      if (res && !res.success) {
        toast.error(res.error || 'Hesap silinemedi.');
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-8">
      {/* Page Title */}
      <div className="pb-3 border-b border-slate-100 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <User className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Profil ve Depolama</h1>
          <p className="text-xs text-slate-500">
            Kişisel hesap bilgileriniz ve depolama alanı kotanız
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profile Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-linear-to-tr from-indigo-600 to-indigo-400 text-white font-bold text-2xl flex items-center justify-center shadow-md shadow-indigo-100">
              {profile.full_name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{profile.full_name}</h2>
              <p className="text-xs text-slate-400">{profile.email}</p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            {/* Edit Full Name */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">Ad Soyad</label>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Düzenle</span>
                  </button>
                )}
              </div>

              {isEditing ? (
                <form onSubmit={handleUpdateName} className="flex gap-2">
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-indigo-600 focus:outline-none"
                    autoFocus
                  />
                  <Button size="sm" type="submit" loading={saving}>
                    <Check className="w-4 h-4" />
                    <span>Kaydet</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setFullName(profile.full_name);
                    }}
                  >
                    İptal
                  </Button>
                </form>
              ) : (
                <p className="text-sm font-medium text-slate-800 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-100">
                  {profile.full_name}
                </p>
              )}
            </div>

            {/* Email info */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                E-posta Adresi
              </label>
              <div className="flex items-center gap-2.5 text-sm text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-100">
                <Mail className="w-4 h-4 text-slate-400" />
                <span>{profile.email}</span>
              </div>
            </div>

            {/* Created At info */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Hesap Oluşturma Tarihi
              </label>
              <div className="flex items-center gap-2.5 text-sm text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-100">
                <Calendar className="w-4 h-4 text-slate-400" />
                <span>{formatDate(profile.created_at)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Quota & Danger Zone */}
        <div className="space-y-6">
          {/* Storage Quota Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Depolama Kotası</h3>
                  <p className="text-[11px] text-slate-400">Toplam 20 MB sınır</p>
                </div>
              </div>
              <span className="text-sm font-bold text-slate-800">{quota.percentage}%</span>
            </div>

            <Progress value={quota.percentage} className="h-3" />

            <div className="grid grid-cols-3 gap-2 pt-2 text-center">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="block text-[10px] text-slate-400 font-medium uppercase">Kullanılan</span>
                <span className="text-xs font-bold text-slate-800 mt-0.5">{quota.usedFormatted}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="block text-[10px] text-slate-400 font-medium uppercase">Kalan</span>
                <span className="text-xs font-bold text-slate-800 mt-0.5">
                  {(quota.remainingBytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="block text-[10px] text-slate-400 font-medium uppercase">Toplam Kota</span>
                <span className="text-xs font-bold text-indigo-600 mt-0.5">{quota.totalFormatted}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed pt-2">
              Çöp kutusunda bekleyen dosyalarınız kalıcı olarak silinene kadar kotanızı kullanmaya devam eder.
            </p>
          </div>

          {/* Danger Zone: Delete Account */}
          <div className="bg-rose-50/50 rounded-2xl border border-rose-200 p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-700">
              <ShieldAlert className="w-5 h-5" />
              <h3 className="text-sm font-bold">Tehlikeli Bölge</h3>
            </div>
            <p className="text-xs text-rose-600/90 leading-relaxed">
              Hesabınızı sildiğinizde depolama alanındaki tüm dosyalarınız, klasörleriniz, paylaşımlarınız ve profiliniz kalıcı olarak silinir. Bu işlem geri alınamaz.
            </p>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteModalOpen(true)}
            >
              Hesabımı Kalıcı Olarak Sil
            </Button>
          </div>
        </div>
      </div>

      {/* Serious Confirmation Modal for Account Deletion */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Hesabınızı Silmek İstediğinize Emin misiniz?"
        message="DİKKAT: Hesabınızı sildiğinizde yüklediğiniz tüm dosyalar depolama sunucularından fiziksel olarak silinecek, klasör ve paylaşım ilişkileri tamamen kaldırılacaktır. Bu işlem kesinlikle geri alınamaz!"
        confirmText="Evet, Hesabımı Kalıcı Olarak Sil"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
