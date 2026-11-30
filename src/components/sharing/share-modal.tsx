'use client';

import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import {
  shareItem,
  listSharesForItem,
  updateSharePermission,
  removeShare,
} from '@/actions/sharing';
import { createPublicLink, revokePublicLink } from '@/actions/extras';
import { ItemType, Share, SharePermission } from '@/types';
import {
  UserPlus,
  Users,
  Link as LinkIcon,
  Copy,
  Trash2,
  Check,
  Shield,
} from 'lucide-react';
import { toast } from 'sonner';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemId: string;
  itemType: ItemType;
  itemName: string;
}

export function ShareModal({
  isOpen,
  onClose,
  itemId,
  itemType,
  itemName,
}: ShareModalProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'link'>('users');
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState<SharePermission>('viewer');
  const [shares, setShares] = useState<Share[]>([]);
  const [loading, setLoading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [publicLinkId, setPublicLinkId] = useState<string | null>(null);
  const [creatingLink, setCreatingLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;
    if (!isOpen) return;

    const fetchShares = async () => {
      setLoading(true);
      try {
        const res = await listSharesForItem(itemType, itemId);
        if (!isCancelled) {
          setShares(res.shares || []);
        }
      } catch {
        // ignore
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    fetchShares();

    return () => {
      isCancelled = true;
    };
  }, [isOpen, itemId, itemType]);

  const refreshShares = async () => {
    setLoading(true);
    try {
      const res = await listSharesForItem(itemType, itemId);
      setShares(res.shares || []);
    } finally {
      setLoading(false);
    }
  };

  const handleShareUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setSharing(true);
    setError(null);

    const res = await shareItem(itemType, itemId, email.trim(), permission);
    setSharing(false);

    if (!res.success) {
      setError(res.error || 'Paylaşım gerçekleştirilemedi.');
    } else {
      toast.success(res.message || 'Öğe başarıyla paylaşıldı.');
      setEmail('');
      refreshShares();
    }
  };

  const handleUpdatePerm = async (shareId: string, newPerm: SharePermission) => {
    const res = await updateSharePermission(shareId, newPerm);
    if (!res.success) {
      toast.error(res.error || 'İzin güncellenemedi.');
    } else {
      toast.success(res.message || 'İzin güncellendi.');
      refreshShares();
    }
  };

  const handleRemove = async (shareId: string) => {
    const res = await removeShare(shareId);
    if (!res.success) {
      toast.error(res.error || 'Paylaşım kaldırılamadı.');
    } else {
      toast.success(res.message || 'Erişim kaldırıldı.');
      refreshShares();
    }
  };

  const handleCreatePublicLink = async () => {
    setCreatingLink(true);
    try {
      const res = await createPublicLink(itemType, itemId);
      if (res.success && res.data) {
        setPublicUrl(res.data.publicUrl);
        setPublicLinkId(res.data.id);
        toast.success(res.message || 'Genel bağlantı oluşturuldu.');
      } else {
        toast.error(res.error || 'Bağlantı oluşturulamadı.');
      }
    } catch {
      toast.error('Bağlantı oluşturulamadı.');
    } finally {
      setCreatingLink(false);
    }
  };

  const handleRevokePublicLink = async () => {
    if (!publicLinkId) return;
    const res = await revokePublicLink(publicLinkId);
    if (res.success) {
      setPublicUrl(null);
      setPublicLinkId(null);
      toast.success(res.message || 'Genel bağlantı iptal edildi.');
    } else {
      toast.error(res.error || 'İşlem başarısız.');
    }
  };

  const handleCopyLink = () => {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    toast.success('Bağlantı panoya kopyalandı.');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Paylaş: ${itemName}`}
      description={
        itemType === 'folder'
          ? 'Bu klasörü paylaştığınızda içerisindeki tüm alt klasörler ve dosyalar da miras yoluyla paylaşılır.'
          : 'Dosyayı diğer kullanıcılarla veya genel bağlantıyla paylaşın.'
      }
      maxWidth="lg"
    >
      <div className="space-y-5">
        {/* Tab selection */}
        <div className="flex border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'users'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Kişilerle Paylaş</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('link')}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'link'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <LinkIcon className="w-4 h-4" />
            <span>Genel Bağlantı (Bonus)</span>
          </button>
        </div>

        {/* Tab 1: Users Sharing */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <form onSubmit={handleShareUser} className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Kişi Ekle (E-posta ile)
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Örn: b@demo.com"
                  className="flex-1 px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-indigo-600 focus:outline-none"
                />
                <select
                  value={permission}
                  onChange={(e) => setPermission(e.target.value as SharePermission)}
                  className="px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-indigo-600 focus:outline-none font-medium text-slate-700"
                >
                  <option value="viewer">Görüntüleyici</option>
                  <option value="editor">Düzenleyici</option>
                </select>
                <Button
                  variant="primary"
                  size="sm"
                  type="submit"
                  loading={sharing}
                  disabled={!email.trim()}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Paylaş</span>
                </Button>
              </div>

              {error && <p className="text-xs text-rose-600">{error}</p>}
            </form>

            {/* List of current shares */}
            <div className="pt-2">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Erişimi Olan Kişiler ({shares.length})
              </h4>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {shares.map((share) => (
                  <div
                    key={share.id}
                    className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                        {share.shared_with?.full_name?.charAt(0) || 'U'}
                      </div>
                      <div className="truncate">
                        <p className="text-xs font-semibold text-slate-800 truncate">
                          {share.shared_with?.full_name || 'Kullanıcı'}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {share.shared_with?.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={share.permission}
                        onChange={(e) =>
                          handleUpdatePerm(share.id, e.target.value as SharePermission)
                        }
                        className="text-xs py-1 px-2 border border-slate-200 rounded-md bg-white text-slate-700"
                      >
                        <option value="viewer">Görüntüleyici</option>
                        <option value="editor">Düzenleyici</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => handleRemove(share.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                        title="Erişimi Kaldır"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {shares.length === 0 && !loading && (
                  <p className="text-xs text-slate-400 text-center py-4">
                    Bu öğe henüz başka bir kullanıcıyla paylaşılmamış.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Public Link */}
        {activeTab === 'link' && (
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-slate-800">
                <Shield className="w-5 h-5 text-indigo-600" />
                <h4 className="text-sm font-semibold">Salt Okunur Genel Bağlantı</h4>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Bağlantıya sahip olan herkes bu öğeyi görüntüleyebilir veya indirebilir. Düzenleme veya silme izni verilmez. İstediğiniz an bağlantıyı iptal edebilirsiniz.
              </p>

              {!publicUrl ? (
                <Button
                  size="sm"
                  onClick={handleCreatePublicLink}
                  loading={creatingLink}
                  className="mt-2"
                >
                  <LinkIcon className="w-4 h-4" />
                  <span>Bağlantı Oluştur</span>
                </Button>
              ) : (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-700"
                    />
                    <Button variant="secondary" size="sm" onClick={handleCopyLink}>
                      {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
                    </Button>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={handleRevokePublicLink}
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Bağlantıyı İptal Et</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="flex justify-end pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Kapat
          </Button>
        </div>
      </div>
    </Modal>
  );
}
