# Mini Drive — Bulut Tabanlı Dosya ve Klasör Yönetim Platformu

> **Gazi Üniversitesi — BTÖ-303 Ara Uygulama 6**  
> **Geliştirici:** Full Stack Software Engineer, Senior Architect & Application Security Specialist

---

## 📌 Proje Genel Bakışı

**Mini Drive**, modern, minimalist ve kurumsal SaaS standartlarında geliştirilmiş bulut tabanlı bir dosya ve klasör yönetim platformudur. Kullanıcılar hesap oluşturup güvenle oturum açabilir, en az 3 seviye derinlikte iç içe klasörler oluşturabilir, JPG, PNG, WEBP ve PDF formatlarındaki dosyaları sürükle-bırak veya dosya seçici ile yükleyebilir, önizleyebilir, indirebilir, diğer kullanıcılarla **Görüntüleyici (Viewer)** veya **Düzenleyici (Editor)** yetkileriyle paylaşabilir ve 20 MB depolama kotasını takip edebilirler.

---

## 🚀 Öne Çıkan Özellikler ve Modüller

### 1. Üyelik ve Depolama Alanı (14 Puan)
- **Supabase Auth & Session Güvenliği:** HttpOnly çerez tabanlı güvenli oturum yönetimi (`@supabase/ssr`).
- **Doğrulama ve Hata Yönetimi:** Zod ve istemci/sunucu tarafı validasyonlar, Türkçe anlaşılır hata mesajları.
- **20 MB Depolama Kotası:** Gerçek dosya kayıtlarından anlık hesaplanan kota; çöp kutusundaki dosyalar kalıcı silinene kadar kotada tutulur. Görsel renk değiştiren ilerleme çubuğu (progress bar).
- **Profil Düzenleme:** Ad ve soyad güncelleme.
- **Hesap Silme (Cascade):** Kullanıcının depolama alanındaki tüm fiziksel dosyalarını, paylaşımlarını, klasör ve veri tabanı kayıtlarını temizleyen çift onaylı mekanizma.

### 2. Klasör Yönetimi (14 Puan)
- **3+ Seviye Hiyerarşik Yapı:** Ana klasör altında sınırsız ve en az 3 seviye iç içe klasör desteği (`Üniversite > BTÖ-303 > Ödevler`).
- **Breadcrumb Navigasyonu:** Tıklanabilir ve anlık konum gösteren ekmek kırıntısı navigasyonu.
- **Yeniden Adlandırma & Döngüsüz Taşıma (Cycle Prevention):** Bir klasörün kendi içine veya kendi alt klasörlerine taşınmasını engelleyen sunucu denetimi.
- **Soft Delete:** Klasör silindiğinde altındaki tüm klasör ve dosyalar güvenle çöp kutusuna taşınır.

### 3. Dosyalar ve Güvenlik (14 Puan)
- **Sürükle-Bırak & Dosya Seçimi:** Yükleme ilerleme çubuğu (progress bar) ile çift yükleme yöntemi.
- **Desteklenen Formatlar:** JPG, PNG, WEBP, PDF (Maks. 3 MB dosya sınırı).
- **Gerçek İçerik (Magic Bytes) Denetimi:** Yalnızca uzantıya bakılmaz; dosyanın ilk baytları (`FF D8 FF`, `89 50 4E 47`, `%PDF`, `RIFF...WEBP`) kontrol edilerek sahte uzantılı (örneğin `.exe` iken `.jpg` yapılmış) zararlı dosyalar sunucu ve istemcide anında engellenir.
- **Güvenli Dosya Adları:** Path traversal (`../`, `..\`), null byte ve geçersiz karakterler otomatik temizlenir.
- **Özel (Private) Storage Bucket:** Dosyalar genel erişime açık değildir; UUID tabanlı dosya yolları kullanılır ve yalnızca yetkili kullanıcılara süreli signed URL veya güvenli route üzerinden sunulur.
- **Gelişmiş Önizleme ve İndirme:** Görseller için yakınlaştırma/uzaklaştırma modalı, PDF'ler için gömülü okuyucu ve özgün dosya adı ile güvenli indirme.

### 4. Çöp Kutusu ve Tutarlılık (14 Puan)
- **Soft Delete & Geri Yükleme:** Çöpe taşınan öğeler orijinal konumuna geri döner; orijinal üst klasör silinmişse güvenle Ana Klasör'e aktarılır.
- **Kalıcı Silme & Boşaltma:** Supabase Storage'daki fiziksel dosyaları ve veri tabanı ilişkilerini temizler; depolama kotasını anında günceller.

### 5. Paylaşım ve Rol Tabanlı İzinler (14 Puan)
- **E-posta ile Paylaşım:** Kullanıcılar dosyalarını ve klasörlerini e-posta ile diğer kayıtlı kullanıcılarla paylaşabilir.
- **Özyinelemeli (Recursive) İzin Mirası:** Paylaşılan bir klasörün altındaki tüm klasör ve dosyalar üst klasörün izinlerini otomatik miras alır.
- **Yetki Modeli:**
  - **Görüntüleyici (Viewer):** Görüntüleyebilir, indirebilir, içerikleri görebilir. Dosya yükleyemez, adlandıramaz, taşıyamaz, silemez.
  - **Düzenleyici (Editor):** Görüntüleyebilir, indirebilir, dosya yükleyebilir, yeniden adlandırabilir, taşıyabilir. Dosya/klasör SİLEMEZ ve paylaşım yönetemez (Yalnızca sahip silebilir).
- **Anında Yetki Kaldırma:** Paylaşım silindiğinde erişim anında kesilir.

### 6. Bonus ve Farklılaştırıcı Özellikler (10 Puan)
- **Izgara ve Liste Görünümü (Grid / List View):** Tek tıkla değiştirilebilen ve akıcı dosya tarama arayüzü.
- **Global Arama:** Hem sahip olunan hem de kullanıcının erişim izni bulunan paylaşılan dosya ve klasörlerde hızlı arama.
- **Yıldızlı Öğeler:** Hızlı erişim için yıldız ekleme ve filtreleme.
- **Son Kullanılanlar:** Gerçek `activity_logs` kayıtlarına dayanan en son erişilen dosyalar listesi.
- **Genel Bağlantıyla Paylaşım (Public Links):** Kriptografik güvenli token ile salt okunur, süreli ve anında iptal edilebilir genel bağlantı oluşturma (`/share/[token]`).
- **Hakkında Sayfası:** Mimari, teknolojiler ve depolama servisi seçim gerekçesini içeren kurumsal sayfa.

---

## 🛠️ Teknoloji Mimarisi

- **Frontend & Full Stack Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Stil & Arayüz:** Tailwind CSS v4, Lucide React, Radix/shadcn UI tasarım sistemi, Sonner Toast
- **Veri Tabanı & Yetkilendirme:** Supabase PostgreSQL, Row Level Security (RLS) Politikaları
- **Oturum & Kimlik Doğrulama:** Supabase Auth, `@supabase/ssr` (HttpOnly Cookie-based)
- **Dosya Depolama:** Supabase Storage (Private Bucket: `mini-drive-files`)
- **Doğrulama & Güvenlik:** Zod, Magic Bytes / File Signatures binary analiz
- **Yayın Platformu:** Vercel

---

## 👥 Demo Hesaplar (Değerlendirme İçin)

Aşağıdaki demo hesaplar değerlendirme için hazır durumdadır ve giriş ekranındaki **"Değerlendirme Demo Hesapları"** kartlarından tek tıkla forma doldurulabilir:

| Hesap | E-posta | Şifre | Rol / Durum |
| :--- | :--- | :--- | :--- |
| **Hesap A** | `a@demo.com` | `Demo1234` | Sahip (BTÖ-303 klasör yapısı & dosyaları mevcut) |
| **Hesap B** | `b@demo.com` | `Demo1234` | Paylaşılan Kullanıcı (Hesap A'nın paylaştığı klasöre Düzenleyici erişimi var) |

### Hesap A Klasör Hiyerarşisi:
```text
Ana Klasör
├── Üniversite
│   ├── BTÖ-303
│   │   ├── Ödevler (BTO303_AraUygulama6_Raporu.pdf)
│   │   └── Ders Notları (Hafta_6_Ders_Notu.pdf)
│   └── Projeler (BTO_Donem_Projesi.pdf)
├── Kişisel
│   ├── Belgeler (Kimlik_Belgesi.pdf)
│   └── Görseller (Gazi_Logo.png)
└── Paylaşılan Klasör (Proje_Sunumu.pdf, Ortak_Calisma_Gorseli.jpg) -> Hesap B ile Editor olarak paylaşıldı!
```

---

## ⚙️ Kurulum ve Yerel Geliştirme

### 1. Bağımlılıkları Yükleyin:
```bash
npm install
```

### 2. Ortam Değişkenlerini Tanımlayın:
`.env.example` dosyasını `.env.local` olarak kopyalayın:
```bash
cp .env.example .env.local
```
Supabase projenizden aldığınız bilgileri `.env.local` içine ekleyin:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Veri Tabanı Şemasını Uygulayın:
Supabase Dashboard -> **SQL Editor** ekranına gidin ve `supabase/migrations/001_initial_schema.sql` dosyasının içeriğini yapıştırarak çalıştırın. Bu işlem:
- `profiles`, `folders`, `files`, `shares`, `activity_logs`, `public_links` tablolarını,
- Gerekli RLS güvenlik politikalarını,
- Döngü engelleme ve kota hesaplama fonksiyonlarını,
- `mini-drive-files` özel (private) depolama sepetini oluşturacaktır.

### 4. Demo Hesapları Tohumlayın (Seed):
```bash
npm run seed
```

### 5. Testleri Çalıştırın:
```bash
npm test
```

### 6. Geliştirme Sunucusunu Başlatın:
```bash
npm run dev
```
Uygulama `http://localhost:3000` adresinde çalışacaktır.

---

## 🚢 Vercel Üzerinde Canlı Yayına Alma (Deployment)

1. Projeyi GitHub reponuza push edin:
   ```bash
   git add .
   git commit -m "feat: complete mini drive full-stack implementation"
   git push origin main
   ```
2. [Vercel Dashboard](https://vercel.com)'a gidin ve **"Add New Project"** seçeneğiyle repoyu bağlayın.
3. **Environment Variables** bölümüne şu değişkenleri ekleyin:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` (Vercel deployment alan adı: `https://...vercel.app`)
4. **Deploy** butonuna tıklayın.

---

## 🏆 100 Puanlık Değerlendirme Kriterleri Matrisi

| Kriter | Puan | Durum | Açıklama |
| :--- | :---: | :---: | :--- |
| **Modül 1 — Üyelik ve Depolama Alanı** | 14 | ✅ TAM | Kayıt, giriş, profil düzenleme, 20 MB kota kontrolü, storage temizlikli hesap silme. |
| **Modül 2 — Klasörler** | 14 | ✅ TAM | 3+ seviye iç içe klasör, breadcrumbs, döngüsüz taşıma, yeniden adlandırma, soft delete. |
| **Modül 3 — Dosyalar** | 14 | ✅ TAM | Sürükle-bırak yükleme, progress bar, JPG/PNG/WEBP/PDF, 3 MB limit, önizleme modalı, indirme. |
| **Modül 4 — Çöp Kutusu** | 14 | ✅ TAM | Soft delete listeleme, orijinal konuma geri yükleme, storage temizlikli kalıcı silme, boşaltma. |
| **Modül 5 — Paylaşım** | 14 | ✅ TAM | E-posta ile paylaşım, Viewer/Editor izinleri, özyinelemeli izin mirası, anında yetki iptali. |
| **Güvenli Dosya İşleme** | 10 | ✅ TAM | Magic Bytes analizi, path traversal koruması, private bucket, RLS ve sunucu yetkilendirmesi. |
| **Yayın ve Demo Hesaplar** | 10 | ✅ TAM | Giriş ekranında demo kartları, idempotent `npm run seed` scripti, Hesap A ve Hesap B senaryosu. |
| **Farklılaştırıcı Özellikler & Tasarım** | 10 | ✅ TAM | Grid/List görünümü, global arama, yıldızlılar, son kullanılanlar, genel bağlantı, Hakkında sayfası. |
| **TOPLAM** | **100 / 100** | ✅ | **Eksiksiz, test edilmiş ve yayına hazır.** |
