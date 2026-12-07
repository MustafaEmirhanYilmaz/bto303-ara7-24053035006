# TaskFlow API — Görev Yönetimi ve REST API Platformu

Gazi Üniversitesi **BTÖ-303 Web Tabanlı Programlama** dersi kapsamında geliştirilen **Ara Uygulama 7: Görev Defteri API'si ve Token** projesi.

## Özellikler

- **Görev Defteri (`/`, `/gorevler`)**: Supabase PostgreSQL üzerinde kalıcı görev ekleme, listeleme, tamamlama durumu değiştirme, silme ve istatistik takibi.
- **Standart REST API (`/api/ping`, `/api/tasks`, `/api/tasks/:id`)**: Bearer token (`API_KEY`) doğrulamalı CRUD API ve tam CORS + `OPTIONS` (204) desteği.
- **API Test Konsolu (`/konsol`)**: Kendi API'nizi ve sınıf arkadaşlarınızın Vercel API adreslerini doğrudan tarayıcıdan test edebileceğiniz Postman benzeri istemci.
- **Harici API Entegrasyonu (`/api/hava`, `/hava-durumu`)**: Open-Meteo verilerini sunucu tarafından çekip sade JSON olarak sunan hava durumu modülü (Ankara, İstanbul, İzmir, Antalya, Eskişehir, Bursa).
- **Nasıl Çalışır? (`/nasil-calisir`) & API Dokümantasyonu (`/api-dokumantasyonu`)**: Mimari anlatım ve kopyalanabilir endpoint örnekleri.

---

## Teknoloji Yığını

- **Framework**: Next.js (App Router, Route Handlers, Server Actions)
- **Dil**: TypeScript
- **Arayüz**: React, Tailwind CSS, Lucide React, Sonner
- **Veritabanı**: Supabase PostgreSQL (`@supabase/supabase-js`)
- **Dağıtım**: Vercel Serverless Functions

---

## Yerel Kurulum

1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. `.env.example` dosyasını `.env.local` olarak kopyalayın ve kendi değerlerinizi girin:
   ```bash
   cp .env.example .env.local
   ```
3. Güvenli bir `API_KEY` üretip `.env.local` dosyasına ekleyin (`tk_` ile başlamalı ve en az 24 karakter olmalıdır):
   ```bash
   node -e "console.log('tk_' + require('crypto').randomBytes(18).toString('hex'))"
   ```
4. `supabase/schema.sql` dosyasını Supabase SQL Editor'de çalıştırın (3 başlangıç görevi yalnızca ilk kurulumda eklenir).
5. Geliştirme sunucusunu başlatın:
   ```bash
   npm run dev
   ```

---

## Vercel Deployment Adımları

### 1. GitHub Deposu Oluşturma
GitHub hesabınızda yeni bir depo (ör. `taskflow-api`) oluşturun. `.env.local` dosyasının `.gitignore` tarafından hariç tutulduğundan emin olun.

### 2. Projeyi GitHub'a Gönderme
```bash
git add .
git commit -m "feat: TaskFlow API tam uygulama"
git branch -M main
git remote add origin https://github.com/KULLANICI_ADINIZ/taskflow-api.git
git push -u origin main
```

### 3. Vercel Üzerinden Projeyi Import Etme
1. [Vercel](https://vercel.com) paneline giriş yapın.
2. **Add New → Project** seçip GitHub deponuzu import edin.
3. Framework Preset otomatik olarak **Next.js** seçilecektir.

### 4. Supabase Projesi Oluşturma
1. [Supabase](https://supabase.com) üzerinde yeni bir proje oluşturun.
2. **Project Settings → API** bölümünden `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`) ve `anon public` anahtarını (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) kopyalayın.

### 5. SQL Şemasını Supabase SQL Editor Üzerinden Çalıştırma
1. Supabase panelinde **SQL Editor** sekmesine gidin.
2. Bu projedeki `supabase/schema.sql` dosyasının içeriğini yapıştırıp **Run** butonuna tıklayın.
3. `public.tasks` ve `public.app_meta` tablolarının oluşturulduğunu ve 3 başlangıç görevinin eklendiğini **Table Editor** üzerinden doğrulayın.

### 6. Vercel Environment Variables Ayarları
Vercel proje ayarlarından **Settings → Environment Variables** sayfasına gidin ve aşağıdaki üç değişkeni ekleyin:

| Değişken Adı | Açıklama | Önerilen Ortam Kapsamı |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase proje URL'i | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonim istemci anahtarı | Production, Preview, Development |
| `API_KEY` | Sunucu tarafı REST API token'ı (`tk_...`) | Production, Preview, Development |

> **Önemli Güvenlik Notu:** `API_KEY` değişkenini kesinlikle `NEXT_PUBLIC_API_KEY` olarak tanımlamayın, kaynak koduna veya `README.md` dosyasına yazmayın.

### 7. API_KEY Oluşturma ve Tanımlama
Yerel terminalinizde aşağıdaki komutla rastgele güvenli bir token üretip Vercel'deki `API_KEY` değerine yapıştırabilirsiniz:
```bash
node -e "console.log('tk_' + require('crypto').randomBytes(18).toString('hex'))"
```

### 8. Deployment İşlemi
Environment variables eklendikten sonra Vercel'de **Deploy** (veya mevcut dağıtımı **Redeploy**) başlatın. Build başarılı olduğunda Vercel size `https://proje-adiniz.vercel.app` adresini verecektir.

### 9. Deployment Sonrası API Testleri

1. **Sağlık kontrolü (`GET /api/ping`)**:
   ```bash
   curl -i https://proje-adiniz.vercel.app/api/ping
   ```
   Beklenen: `HTTP 200` ve `{"ok":true}`.

2. **Tokensız erişim engeli (`401`)**:
   ```bash
   curl -i https://proje-adiniz.vercel.app/api/tasks
   ```
   Beklenen: `HTTP 401` ve `{"error":"Geçersiz veya eksik API anahtarı"}`.

3. **Token ile görev listeleme (`200`)**:
   ```bash
   curl -i https://proje-adiniz.vercel.app/api/tasks \
     -H "Authorization: Bearer YOUR_API_KEY"
   ```

4. **Yeni görev ekleme (`201`)**:
   ```bash
   curl -i -X POST https://proje-adiniz.vercel.app/api/tasks \
     -H "Authorization: Bearer YOUR_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{"title":"Vercel canlı test görevi"}'
   ```

5. **Hava durumu proxy testi (`200`)**:
   ```bash
   curl -i "https://proje-adiniz.vercel.app/api/hava?city=Ankara"
   ```

6. **Tarayıcı üzerinden CORS testi**:
   `/konsol` sayfasını açıp başka bir arkadaşınızın Vercel adresini ve paylaştığı token'ı girerek `GET /api/tasks` ve `POST /api/tasks` çağrılarını test edin.
