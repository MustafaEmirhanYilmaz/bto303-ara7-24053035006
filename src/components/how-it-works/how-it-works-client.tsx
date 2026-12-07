'use client';

import React, { useState } from 'react';
import {
  Check,
  CloudSun,
  Copy,
  Edit3,
  Globe,
  KeyRound,
  RotateCcw,
  Save,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

const DEFAULT_SUMMARY =
  'API, uygulamamızdaki verilerin başka programlar tarafından belirli kurallar aracılığıyla kullanılmasını sağlar. Görev Defteri uygulamamızda görevler hem web sayfasından hem de REST API üzerinden yönetilebilir. Token, API\'ye erişmek isteyen programın yetkili olup olmadığını kontrol etmek için kullanılır. Sunucu gelen istekteki Bearer token değerini kendi ortam değişkenindeki API_KEY ile karşılaştırır. Hava durumu bilgisi için uygulamamızın sunucusu Open-Meteo servisine istek gönderir ve aldığı JSON verisini sayfamızda gösterir. API Test Konsolu sayesinde başka bir öğrencinin API adresine bağlanarak görev listesini okuyabilir ve izin verilen şekilde yeni bir test görevi ekleyebiliriz.';

const TOPICS = [
  {
    number: '01',
    title: 'API nedir ve ne işe yarar?',
    icon: Globe,
    color: 'bg-indigo-50 text-indigo-600',
    description:
      'İstemcilerin (web arayüzü, mobil uygulama veya başka sunucular) veritabanındaki görevlere standart HTTP metotları (GET, POST, PUT, DELETE) ve JSON formatı üzerinden güvenli biçimde erişmesini sağlar.',
  },
  {
    number: '02',
    title: 'Token ne işe yarar?',
    icon: KeyRound,
    color: 'bg-violet-50 text-violet-600',
    description:
      'Yetkisiz kişilerin görev listemizi görmesini veya değiştirmesini engeller. İstemci Authorization: Bearer <token> başlığı ile anahtarını gönderir; sunucu bunu yalnızca ortam değişkeninde saklanan API_KEY ile doğrular.',
  },
  {
    number: '03',
    title: 'Harici servis nasıl çağrılır?',
    icon: CloudSun,
    color: 'bg-sky-50 text-sky-600',
    description:
      'Tarayıcı dış servise doğrudan gitmek yerine önce kendi sunucumuzdaki /api/hava endpoint\'ine istek atar. Next.js sunucusu Open-Meteo servisinden veriyi çeker, sadeleştirir ve güvenli JSON çıktısı döndürür.',
  },
  {
    number: '04',
    title: 'Başka bir arkadaşın API\'sinde ne görüldü?',
    icon: Share2,
    color: 'bg-emerald-50 text-emerald-600',
    description:
      'API Test Konsolu üzerinden CORS başlıkları açık ve aynı sözleşmeye uyan farklı bir Vercel adresine bağlanıldığında, arkadaşımızın Supabase tablosundaki görevler okunabilir ve yetkili token ile yeni görev eklenebilir.',
  },
];

export function HowItWorksClient() {
  const [summaryText, setSummaryText] = useState(DEFAULT_SUMMARY);
  const [draftText, setDraftText] = useState(DEFAULT_SUMMARY);
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  function handleSave() {
    const clean = draftText.trim();
    if (!clean) {
      toast.error('Açıklama metni boş bırakılamaz.');
      return;
    }
    setSummaryText(clean);
    setIsEditing(false);
    toast.success('Açıklama metni güncellendi.');
  }

  function handleReset() {
    setSummaryText(DEFAULT_SUMMARY);
    setDraftText(DEFAULT_SUMMARY);
    setIsEditing(false);
    toast.info('Varsayılan anlatım metnine dönüldü.');
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      toast.success('Metin panoya kopyalandı.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Kopyalama başarısız oldu.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Ana 6 Cümlelik Özet Kartı */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Kısa Sistem Özeti (6 Cümle)
            </h2>
            <p className="text-xs text-slate-500">
              Değerlendirme sunumunda kullanmak üzere kendi cümlelerinizle de
              düzenleyebilirsiniz.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isEditing ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopy()}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Kopyalandı' : 'Kopyala'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDraftText(summaryText);
                    setIsEditing(true);
                  }}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Metni Düzenle
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Varsayılana Dön
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleSave}
                >
                  <Save className="h-3.5 w-3.5" />
                  Kaydet
                </Button>
              </>
            )}
          </div>
        </div>

        {isEditing ? (
          <div className="mt-4 space-y-2">
            <textarea
              rows={5}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 p-4 text-sm leading-relaxed text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-5 text-sm leading-7 text-slate-800">
            {summaryText}
          </p>
        )}
      </section>

      {/* 4 Temel Kavram Kartı */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {TOPICS.map((topic) => {
          const Icon = topic.icon;
          return (
            <article
              key={topic.number}
              className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${topic.color}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-slate-400">
                      BÖLÜM {topic.number}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {topic.title}
                    </h3>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                {topic.description}
              </p>
            </article>
          );
        })}
      </section>
    </div>
  );
}
