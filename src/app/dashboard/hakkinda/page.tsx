import React from 'react';
import {
  Info,
  Cloud,
  ShieldCheck,
  Layers,
  Database,
  Lock,
  Share2,
  Trash2,
  FileCheck,
} from 'lucide-react';

export default function AboutPage() {
  const technologies = [
    { name: 'Next.js 16 (App Router)', category: 'Frontend & Backend Framework' },
    { name: 'React 19 & TypeScript', category: 'Kullanıcı Arayüzü & Tip Güvenliği' },
    { name: 'Tailwind CSS & shadcn/ui', category: 'Modern ve Duyarlı Tasarım' },
    { name: 'Supabase PostgreSQL', category: 'İlişkisel Veri Tabanı & RLS' },
    { name: 'Supabase Auth & @supabase/ssr', category: 'Güvenli Oturum & Kimlik Doğrulama' },
    { name: 'Supabase Storage (Private)', category: 'Özel Bulut Dosya Saklama' },
    { name: 'Zod & Magic Bytes', category: 'Gerçek Dosya Türü & Boyut Doğrulama' },
    { name: 'Vercel', category: 'Bulut Dağıtım & Edge Ağı' },
  ];

  return (
    <div className="max-w-4xl space-y-8">
      {/* Header */}
      <div className="pb-3 border-b border-slate-100 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <Info className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Mini Drive Hakkında</h1>
          <p className="text-xs text-slate-500">
            Gazi Üniversitesi BTÖ-303 Ara Uygulama 6 Projesi
          </p>
        </div>
      </div>

      {/* Main Purpose Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Cloud className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Projenin Amacı</h2>
            <p className="text-xs text-slate-500">Bulut tabanlı dosya ve klasör yönetim sistemi</p>
          </div>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed pt-2">
          Mini Drive; kullanıcıların dosyalarını ve klasörlerini güvenli, hızlı ve kullanıcı dostu bir arayüzle bulutta saklamalarını, en az 3 seviye derinlikte hiyerarşik olarak düzenlemelerini, diğer kullanıcılarla görüntüleyici (viewer) veya düzenleyici (editor) rolleriyle paylaşabilmelerini ve 20 MB depolama kotası sınırları dahilinde yönetebilmelerini sağlayan kurumsal düzeyde bir SaaS uygulamasıdır.
        </p>
      </div>

      {/* Cloud Storage Architecture & Exact Mandatory Statement */}
      <div className="bg-linear-to-br from-indigo-50/70 to-white rounded-2xl border border-indigo-100 p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-indigo-950">Bulut Depolama Mimarisi</h2>
            <p className="text-xs text-indigo-600">Depolama Servisi Seçiminin Nedeni</p>
          </div>
        </div>

        <blockquote className="p-4 bg-white rounded-xl border-l-4 border-indigo-600 shadow-xs text-sm text-slate-800 font-medium leading-relaxed">
          &ldquo;Mini Drive, dosyaların güvenli ve kalıcı biçimde saklanabilmesi için Supabase Storage altyapısını kullanır. Supabase Storage&apos;ın PostgreSQL tabanlı veri tabanı ve erişim politikalarıyla entegre çalışması, dosya yönetimi ve kullanıcı yetkilendirmesinin tek bir altyapı üzerinde tutarlı biçimde gerçekleştirilmesini sağlar.&rdquo;
        </blockquote>

        <p className="text-xs text-slate-600 leading-relaxed">
          Tüm yüklemeler <strong>PRIVATE</strong> depolama sepetinde (bucket) saklanır. Dosyalar herkese açık genel URL&apos;lerle sunulmaz; her erişim isteğinde sunucu tarafında yetki kontrolü yapılır ve yalnızca yetkili kullanıcılar için kısa süreli imzalı URL&apos;ler (signed URLs) üretilir.
        </p>
      </div>

      {/* Security Architecture */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Güvenlik Yaklaşımı ve Önlemler</h2>
            <p className="text-xs text-slate-500">Çok katmanlı sunucu ve veri tabanı güvenliği</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-1">
              <FileCheck className="w-4 h-4 text-indigo-600" />
              <span>Gerçek İçerik (Magic Bytes) Kontrolü</span>
            </h3>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Yalnızca uzantıya değil, dosya içeriğinin ilk baytlarına (dosya imzasına) bakılarak sahte uzantılı ve zararlı dosyalar reddedilir.
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-1">
              <Lock className="w-4 h-4 text-indigo-600" />
              <span>Sunucu Tarafı Kota Denetimi</span>
            </h3>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Maksimum 3 MB dosya boyutu ve 20 MB kullanıcı kotası hem tarayıcıda hem de sunucu eylemlerinde sıkı biçimde denetlenir.
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-1">
              <Share2 className="w-4 h-4 text-indigo-600" />
              <span>Özyinelemeli (Recursive) Yetki Modeli</span>
            </h3>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Paylaşılan bir klasörün altındaki tüm alt klasörler ve dosyalar miras yoluyla erişilir. Düzenleyiciler dosya silebilir veya paylaşım yönetemez.
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-1">
              <Trash2 className="w-4 h-4 text-indigo-600" />
              <span>Veri Tutarlılığı & Çift Taraflı Temizlik</span>
            </h3>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Hesap veya dosya kalıcı olarak silindiğinde hem PostgreSQL veri tabanındaki ilişkiler hem de Supabase Storage nesneleri tam olarak temizlenir.
            </p>
          </div>
        </div>
      </div>

      {/* Technology Stack Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Kullanılan Teknolojiler</h2>
            <p className="text-xs text-slate-500">Mimari bileşenler ve kütüphaneler</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2">
          {technologies.map((tech) => (
            <div key={tech.name} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs font-bold text-slate-800">{tech.name}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{tech.category}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
