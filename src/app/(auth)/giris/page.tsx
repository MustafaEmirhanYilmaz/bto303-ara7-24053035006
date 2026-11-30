'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Cloud,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { loginUser } from '@/actions/auth';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);

  const fillDemoAccount = (demoEmail: string, demoPass: string, label: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setCopiedAccount(label);
    toast.success(`${label} bilgileri forma aktarıldı.`);
    setTimeout(() => setCopiedAccount(null), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Lütfen e-posta ve şifrenizi girin.');
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('email', email);
    formData.append('password', password);

    const res = await loginUser(null, formData);
    setLoading(false);

    if (res && !res.success) {
      setError(res.error || 'Giriş yapılamadı.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 mb-4">
          <Cloud className="w-8 h-8" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Mini Drive
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Bulut tabanlı güvenli dosya ve klasör yönetim platformu
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl shadow-slate-200/50 sm:rounded-2xl sm:px-10 border border-slate-100">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-slate-900">Hoş Geldiniz</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Hesabınıza giriş yaparak dosyalarınıza erişin.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                E-posta Adresi
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@alanadi.com"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-indigo-600 focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Şifre
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-indigo-600 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                />
                <span>Beni hatırla</span>
              </label>
              <Link
                href="/kayit"
                className="font-medium text-indigo-600 hover:text-indigo-500"
              >
                Hesabınız yok mu?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full font-semibold shadow-md shadow-indigo-100"
              loading={loading}
            >
              <span>Giriş Yap</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </form>

          {/* Demo Accounts Section */}
          <div className="mt-8 pt-6 border-t border-slate-100">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Değerlendirme Demo Hesapları
              </h4>
            </div>

            <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">
              Tek tıkla formu doldurarak test edebilirsiniz:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Hesap A */}
              <div className="p-3 rounded-xl border border-indigo-100 bg-indigo-50/40 hover:bg-indigo-50 transition-colors">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-indigo-950">Hesap A (Sahip)</span>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('a@demo.com', 'Demo1234', 'Hesap A')}
                    className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedAccount === 'Hesap A' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedAccount === 'Hesap A' ? 'Seçildi' : 'Doldur'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-700 font-mono">a@demo.com</p>
                <p className="text-[11px] text-slate-500 font-mono">Demo1234</p>
              </div>

              {/* Hesap B */}
              <div className="p-3 rounded-xl border border-sky-100 bg-sky-50/40 hover:bg-sky-50 transition-colors">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-sky-950">Hesap B (Paylaşılan)</span>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('b@demo.com', 'Demo1234', 'Hesap B')}
                    className="text-[11px] font-semibold text-sky-600 hover:text-sky-800 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedAccount === 'Hesap B' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedAccount === 'Hesap B' ? 'Seçildi' : 'Doldur'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-700 font-mono">b@demo.com</p>
                <p className="text-[11px] text-slate-500 font-mono">Demo1234</p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-6">
          Gazi Üniversitesi BTÖ-303 Ara Uygulama 6 Projesi
        </p>
      </div>
    </div>
  );
}
