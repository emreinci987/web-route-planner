# YolZeka — Çalıştırma Raporu

**Tarih:** 2026-08-03
**Amaç:** Bu repoyu sıfırdan (veya mevcut haliyle) macOS'ta ayağa kaldırmak için gereken her şey.

---

## 1. Bu Repo Nedir?

**YolZeka** — Türkçe, akıllı rota planlayıcı web uygulaması. İki lokasyon arası alternatif güzergâhları gösterir ve "ne zaman çıkmalıyım?" sorusuna trafik tahmin modeliyle cevap verir.

- **Tamamen frontend** bir projedir — ayrı bir backend sunucusu **yoktur**. Tek çalıştırılacak şey Vite dev sunucusudur.
- Kod `app/` klasöründedir; repo kökünde sadece dokümanlar ve `baslat.sh` vardır.
- Rota/harita verisi Google Maps Platform'dan gelir; API anahtarı yoksa uygulama otomatik olarak **mock (sahte veri) moduna** düşer — yani anahtarsız da tam çalışır.

## 2. Teknik Özet

| Bileşen | Sürüm / Detay |
|---|---|
| Node.js | 20+ gerekli (bu makinede v26.0.0 mevcut ✔) |
| Paket yöneticisi | npm (11.12.1 ✔) |
| Build aracı | Vite 7.2.4 |
| Framework | React 19 + TypeScript 5.9 |
| Stil | Tailwind CSS 3.4 + shadcn/ui |
| Harita | @vis.gl/react-google-maps (Google Maps JavaScript API, WebGL vektör) |
| Rota verisi | Google Routes API + Places API (anahtar yoksa `MockRoutingService`) |
| Test | Vitest (211 test) + Playwright E2E (6 test) |

**Gerekli ortam değişkenleri** (`app/.env` — zaten mevcut):

```env
VITE_GOOGLE_MAPS_API_KEY=...   # Maps JS + Routes + Places API'leri etkin anahtar
VITE_GOOGLE_MAPS_MAP_ID=...    # WebGL vektör harita için Map ID
```

> **Önemli:** Google Cloud Console'da API anahtarı HTTP referrer kısıtlıysa, `http://localhost:5175/*` adresine izin verilmiş olmalı. Bu yüzden dev sunucusu **sabit olarak 5175 portunda** çalışacak şekilde ayarlandı (`app/vite.config.ts` → `port: 5175, strictPort: true`). Port doluysa Vite başka porta kaçmaz, hata verir.

## 3. Hızlı Başlangıç (Tek Komut)

Repo kökünde:

```bash
./baslat.sh
```

Script şunları yapar:

1. Node.js 20+ ve npm var mı kontrol eder
2. `node_modules` yoksa (veya `package-lock.json` daha yeniyse) `npm install` çalıştırır
3. `app/.env` ve Google API anahtarını kontrol eder (yoksa mock mod uyarısı verir)
4. **Port 5175 boş mu** kontrol eder — doluysa hangi işlemin tuttuğunu gösterip çıkar
5. Tarayıcıyı `http://localhost:5175` ile açar ve dev sunucusunu başlatır

Durdurmak için: **Ctrl+C**

### Script varyantları

| Komut | Ne yapar |
|---|---|
| `./baslat.sh` | Dev sunucusu → http://localhost:5175 |
| `./baslat.sh --test` | Önce 211 unit/entegrasyon testini koşturur, sonra sunucuyu başlatır |
| `./baslat.sh --build` | Production build alır, preview sunucusu → http://localhost:4173 |

## 4. Manuel Çalıştırma (Scriptsiz)

```bash
cd app
npm install        # sadece ilk sefer
npm run dev        # → http://localhost:5175
```

## 5. Diğer Komutlar (app/ içinden)

| Komut | Açıklama |
|---|---|
| `npm run test` | Vitest: 211 unit + integration + performance testi (~76 sn) |
| `npm run test:watch` | Testleri izleme modunda çalıştırır |
| `npm run test:e2e` | Playwright E2E (production build üzerinde, port 4173) |
| `npm run build` | `tsc -b && vite build` → `app/dist/` |
| `npm run preview` | Build'i yerelde servis eder |
| `npm run lint` | ESLint |

## 6. Sayfalar

| URL | İçerik |
|---|---|
| `/` | Ana sayfa (hero, özellikler, animasyonlar) |
| `/planla` | **Asıl uygulama:** rota planlayıcı + kalkış-zamanı önerisi |
| `/nasil-calisir` | Mimari ve tahmin modeli anlatımı |
| `/sss` | SSS + Google API kurulum rehberi |
| `/hakkinda` | Hakkında sayfası |

## 7. Sorun Giderme

| Belirti | Sebep | Çözüm |
|---|---|---|
| `Port 5175 zaten kullanımda` | Önceki sunucu kapanmamış | `kill $(lsof -ti :5175)` sonra tekrar `./baslat.sh` |
| Harita gri/boş, `ApiNotActivatedMapError` | Maps JS API etkin değil | `GOOGLE-API-KURULUM-REHBERI.md` Adım 3 |
| `RefererNotAllowedMapError` | Anahtar kısıtında `http://localhost:5175/*` yok | Cloud Console → Credentials → referrer ekle |
| Rota/öneriler sahte görünüyor | `.env` okunamadı, mock moddasın | `app/.env` dosyasını kontrol et, sunucuyu yeniden başlat |
| `npm install` hatası | Node sürümü eski | Node 20+ kur (`brew install node`) |
| Google anahtarını yeni ekledim, değişmedi | Vite `.env`'i sadece başlangıçta okur | Ctrl+C → `./baslat.sh` ile yeniden başlat |

## 8. İlk Kurulum Özeti (sıfır makinede)

```bash
brew install node          # Node 20+ (bu makinede zaten var)
cd web-route-planner       # repo kökü
./baslat.sh                # hepsi bu
```

Google API anahtarlarını sıfırdan almak gerekirse adım adım kılavuz: **`GOOGLE-API-KURULUM-REHBERI.md`** (anahtar kısıtlamasına `http://localhost:5175/*` eklemeyi unutma).
