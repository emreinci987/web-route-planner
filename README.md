<div align="center">

# HTG

### Akıllı rota planlayıcı ve "ne zaman çıkmalıyım?" asistanı

Koyu temalı, WebGL vektör harita üzerinde alternatif güzergâhları listeleyen, **zaman serisi tahmin modeliyle** en iyi kalkış saatini öneren Türkçe web uygulaması.

**Tamamen frontend** — backend yok, sadece Vite dev sunucusu.

[Özellikler](#-özellikler) · [Hızlı Başlangıç](#-hızlı-başlangıç) · [.env Rehberi](#️-env-doldurma-rehberi) · [Google API](#-google-maps-api-kurulumu) · [Mimari](#-mimari) · [Testler](#-testler) · [SSS](#-sss)

</div>

---

## 🎯 Bu Proje Nedir?

**HTG**, "Kadıköy'den Beşiktaş'a gitmem lazım — **şimdi mi çıksam, 30 dk sonra mı?**" sorusuna veriye dayalı bir cevap veren bir web uygulamasıdır.

İki nokta arasında **Google Routes API** ile alternatif güzergâhları çeker (en hızlı, en kısa, alternativesiz vb.), her birinin süre/mesafe/trafik yoğunluğunu gösterir. Asıl fark yaratan kısım: her rota için sonraki birkaç saate yayılan bir **kalkış-zamanı tahmin serisi** üretir ve "şimdi çıkarsan 35 dk, **30 dk sonra çıkarsan 28 dk** — 7 dk kazanırsın" önerisi sunar. Tahmin, kod içindeki **zaman serisi modeli** (`trafficModel.ts`) ile yapılır; her senaryo için yalnızca **tek canlı** Google Routes ölçümü alınır, gelecek saatler yerel modelle ölçeklenir — böylece API kota maliyeti düşük kalır.

> **Anahtarsız da çalışır.** Google API anahtarı yoksa uygulama otomatik olarak **mock (sahte veri)** moduna düşer: 22 bilinen Türkiye lokasyonu, haversine × yol katsayısı, saat-bazlı trafik gecikmesiyle gerçekçi ama deterministik veri üretir. Kod değişikliği gerekmez — anahtarı `.env`'e koyunca gerçek servise geçer.

---

## ✨ Özellikler

### Rota Planlama
- 🔍 **Places Autocomplete** — iki lokasyon input'unda anlık yer önerileri
- 🗺️ **WebGL vektör harita** — koyu stil, tilt/3D, gerçek trafik katmanı
- 🛣️ **Alternatif güzergâhlar** — en hızlı/kısa/alternatif rota kartları, süre-mesafe-trafik rozeti, mini sparkline
- 🧭 **Adım adım navigasyon** — yol tarifi talimatları
- 🚗 **Çoklu mod** — araba, yürüyüş, bisiklet; otoyol/ferry/from charging istenmeyenleri dışlama
- 📍 **"Konumumu kullan"** — cihaz GPS'i ile kalkış noktası

### Akıllı Kalkış-Zamanı Önerisi
- ⏱️ **Tahmin grafiği** — sonraki saatler için süre tahminleri (recharts)
- 🎯 **"En iyi kalkış" rozeti** — minimum süreli kalkış + kazanç (dk)
- 📊 **Zaman slider'ı** — istediğin kalkış saatini seç, tahmini gör
- 🎚️ **Güven skoru** — tahminin ne kadar stabil olduğunu gösteren yüzde
- 📈 **Trend okları** — trafik artıyor/azıyor/sabit göstergesi

### Hava ve Yağmur
- 🌦️ **Canlı hava durumu şeridi** — başlangıç/varış için güncel sıcaklık + durum (Google Weather API)
- 🌧️ **Yağmur radarı** — harita üzerinde hareketli yağış katmanı (**RainViewer**, anahtar gerektirmez)

### Deneyim
- 🌙 **Koyu tema** — "karanlık harita + neon rota" estetiği
- 📱 **Mobil uyumlu** — bottom-sheet, dokunmatik optimizasyonu
- ⚡ **Animasyonlar** — GSAP + Framer Motion + Lenis smooth scroll
- ♿ **Erişilebilirlik** — `prefers-reduced-motion` desteği, klavye navigasyonu, ARIA

---

## 🚀 Hızlı Başlangıç

### Gereksinimler

| Bileşen | Sürüm | Not |
|---|---|---|
| **Node.js** | 20+ zorunlu | Vite 7 gereği. LTS önerilir: <https://nodejs.org> |
| **npm** | 10+ | Node ile birlikte gelir |
| **Google Cloud hesabı** | — | Sadece gerçek veri için. Anahtarsız mock mod çalışır. |

### Tek Komutla Başlat

#### macOS / Linux

```bash
./baslat.sh
```

#### Windows (PowerShell)

```powershell
.\baslat.ps1
```

Script ne yapar?
1. Node.js 20+ ve npm var mı kontrol eder
2. `node_modules` yoksa (veya `package-lock.json` daha yeniyse) `npm install` çalıştırır
3. `app/.env` ve Google API anahtarını kontrol eder (yoksa mock mod uyarısı verir)
4. **Port 5175 boş mu** kontrol eder — doluysa hangi işlemin tuttuğunu gösterir
5. Tarayıcıyı `http://localhost:5175` ile açar ve dev sunucusunu başlatır

Durdurmak için: **Ctrl+C**

### Script Varyantları

| Komut (mac/Linux) | Komut (Windows) | Ne yapar |
|---|---|---|
| `./baslat.sh` | `.\baslat.ps1` | Dev sunucusu → <http://localhost:5175> |
| `./baslat.sh --test` | `.\baslat.ps1 -Test` | Önce unit testleri koşturur, sonra başlatır |
| `./baslat.sh --build` | `.\baslat.ps1 -Build` | Production build + preview → <http://localhost:4173> |
| — | `.\baslat.ps1 -Help` | Yardımı gösterir (sadece Windows) |

> **Not:** Windows'ta script çalışmıyorsa önce Execution Policy'yi görün:
> ```powershell
> Get-ExecutionPolicy -Scope CurrentUser
> # Kısıtlıysa (Restricted) kendin için serbest bırak:
> Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
> ```

### Manuel Kurulum (Scriptsiz)

```bash
cd app
npm install
npm run dev   # → http://localhost:5175
```

---

## ⚙️ `.env` Doldurma Rehberi

Uygulamanın tüm yapılandırması `app/.env` dosyasındaki üç ortam değişkeniyle yapılır. `app/.env.example`'ı kopyalayarak başla:

```bash
cd app
cp .env.example .env      # macOS / Linux
copy .env.example .env    # Windows CMD
Copy-Item .env.example .env   # Windows PowerShell
```

### Değişkenler

| Değişken | Zorunluluk | Açıklama |
|---|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | ✅ Zorunlu | Maps JavaScript + Routes + Places API'leri etkin **API anahtarı**. Boşsa uygulama mock modda çalışır. |
| `VITE_GOOGLE_MAPS_MAP_ID` | ✅ Zorunlu | WebGL **vektör** harita için Map ID (tilt, 3D, koyu stil). Raster Map ID *çalışmaz*. |
| `VITE_GOOGLE_MAPS_MAP_ID_SATELLITE` | 🔶 Opsiyonel | "Hybrid" tabanlı vector Map ID. Set edilirse **Uydu modu** photorealistic 3D çalışır; boşsa Uydu butonu disabled kalır. |

### Örnek `.env` Dosyası

```env
# Zorunlu
VITE_GOOGLE_MAPS_API_KEY=AIzaSyA...senin_anahtarin...
VITE_GOOGLE_MAPS_MAP_ID=abcdef1234567890

# Opsiyonel — Uydu 3D için
VITE_GOOGLE_MAPS_MAP_ID_SATELLITE=
```

### Önemli Kurallar

1. **`.env` git'e commit edilmez** — `.gitignore` içinde (`app/.env.example` commit edilir, yer tutucu içerir).
2. **Vite `.env`'i sadece başlangıçta okur** — anahtarı değiştirip `Ctrl+C` → yeniden başlatmalısın.
3. **Anahtar değeri `your_...` ile başlamamalı** — script bunu yer tutucu sayar ve mock modda kalır.
4. **Anahtarı çift tırnak içine almaya gerek yok** — `VITE_GOOGLE_MAPS_API_KEY=AIza...` yeterli.
5. **Tüm değerler tarayıcıya gider** — Vite `VITE_` önekli değişkenleri bundle'a gömer. Gizli kalması gereken bir şey koyma; mutlaka [HTTP referrer kısıtı](#adım-4--api-anahtarını-kısıtla-önemli) ekle.

---

## 🔑 Google Maps API Kurulumu

Detaylı adım adım rehber için: [`GOOGLE-API-KURULUM-REHBERI.md`](GOOGLE-API-KURULUM-REHBERI.md). Özet aşağıda.

### Hangi API'ler Gerekli?

| API | Zorunluluk | Ne için |
|---|---|---|
| **Maps JavaScript API** | ✅ Zorunlu | WebGL vektör harita, koyu stil, trafik katmanı |
| **Routes API** | ✅ Zorunlu | `computeRoutes` — alternatif güzergâhlar + trafik-aware süre tahminleri |
| **Places API (New)** | ✅ Zorunlu | Lokasyon autocomplete + seçili yeri koordinata çözümle. **REST (New)** uçları kullanılır; legacy "Places API" yeterli değil |
| **Weather API** | 🔶 Opsiyonel | Güncel hava durumu şeridi. Kapalıysa şerit gizlenir, uygulama normal çalışır |
| **Roads API** | 🔶 Opsiyonel | Snap-to-road (görsel iyileştirme) |
| **Map Tiles API** | 🔶 Opsiyonel | Uydu 3D / Hybrid Map ID için |
| **RainViewer** (3. parti) | ❌ Anahtar gerekmez | Yağmur radarı katmanı — ücretsiz tile servisi |

### Adım Adım Kurulum

#### Adım 1 — Cloud Projesi Oluştur
1. <https://console.cloud.google.com> adresine giriş yap.
2. Üstteki proje seçiciden **New Project** → isim ver (örn. `htg`) → **Create**.

#### Adım 2 — Faturalandırma Hesabı Bağla
1. Sol menü → **Billing** → **Link a billing account**.
2. Kart bilgisi gerekir, **ama** Google her ay **$200 (Essentials katmanı, ~10.000 çağrı/SKU)** ücretsiz kredi verir. Kişisel/demo kullanımı genelde ücretsiz kalır. Üst limit alarmı için Adım 5'e bak.

#### Adım 3 — API'leri Etkinleştir
Sol menü → **APIs & Services** → **Library** → sırayla ara ve **Enable** de:

- `Maps JavaScript API`
- `Routes API`
- `Places API (New)` ← **"New"** olduğuna dikkat et
- (Opsiyonel) `Weather API`
- (Opsiyonel) `Roads API`
- (Opsiyonel — Uydu 3D için) `Map Tiles API`

#### Adım 4 — API Anahtarını Oluştur ve KISITLA (önemli!)
1. **APIs & Services** → **Credentials** → **Create Credentials** → **API key**.
2. Oluşan anahtara tıkla → **Restrict key**:
   - **Application restrictions:** `HTTP referrers (web sites)` → şunları ekle:
     - `http://localhost:5175/*` (geliştirme — port **5175 olmak zorunda**, aşağıya bak)
     - `https://senindomain.com/*` (yayın, varsa)
   - **API restrictions:** `Restrict key` → yukarıdaki 3–4 API'yi seç.
3. **Save.** Kısıtlama yapmazsan anahtar çalınıp başkalarının kotanı tüketmesine yol açar.

> ⚠️ **Port 5175 Neden Sabit?** Dev sunucusu `app/vite.config.ts` içinde `port: 5175, strictPort: true` ile sabitlenmiştir. Bunun sebebi: Google Cloud Console'daki HTTP referrer kısıtının `http://localhost:5175/*` olarak ayarlanmış olması. Başka bir portta harita yüklenmez, `RefererNotAllowedMapError` alırsın. `strictPort` sayesinde Vite otomatik olarak başka porta kaçmaz; doluysa hata verir.

#### Adım 5 — Kota ve Bütçe Alarmı
1. **APIs & Services** → her API → **Quotas** — günlük limitleri gözden geçir.
2. **Billing** → **Budgets & alerts** → örn. 5 USD eşiğinde e-posta alarmı kur.

#### Adım 6 — Map ID Oluştur (WebGL vektör için)
1. Sol menü → **Maps** → **Map Management** → **Create Map ID**.
2. Map type: **JavaScript** → **Vector** (Raster **DEĞİL** — tilt/3D yalnız vector'de çalışır).
3. (İsteğe bağlı) **Map Styles**'tan koyu stil oluştur ve Map ID'ye bağla. Stil yoksa da çalışır; uygulamanın kendi koyu fallback'i devreye girer.
4. Oluşan **Map ID** değerini kopyala → `.env`'de `VITE_GOOGLE_MAPS_MAP_ID` olarak ekle.

#### Adım 6b (Opsiyonel) — Uydu 3D için Hybrid Map ID
1. **Maps** → **Map Styles** → **Create Style** → **Hybrid** (veya Satellite) template.
2. Stil kaydet → **Map Management** → **Create Map ID** → JavaScript + Vector, Hybrid stiline bağlı.
3. Bu Map ID'yi `.env`'de `VITE_GOOGLE_MAPS_MAP_ID_SATELLITE` olarak ekle.
4. **Map Tiles API** etkin olmalı (Adım 3).

#### Adım 7 — Anahtarları Projeye Ekle
`app/.env` dosyasını doldur (yukarıdaki [.env Rehberi](#️-env-doldurma-rehberi)'ne bak), sonra sunucuyu yeniden başlat. `getRoutingService()` factory'si anahtarı görünce otomatik olarak **Google servislerine** geçer.

### Fiyatlandırma Özeti (2026)

- Google Maps Platform SKU bazlı ücretlendirir; her SKU için aylık **ücretsiz çağrı katmanı** (~10.000 çağrı/ay, Essentials katmanı).
- Kalkış-zamanı önerisi **kota dostu** tasarlandı: her senaryo için Routes API'ye **tek canlı çağrı** yapılır, gelecek saatler yerel zaman serisi modeliyle ölçeklenir.
- Resmi fiyatlandırma: <https://mapsplatform.google.com/pricing/>

### Doğrulama Kontrol Listesi

- [ ] Harita gerçek Google WebGL haritası olarak yükleniyor (mock SVG yerine)
- [ ] Lokasyon inputlarında gerçek Places autocomplete önerileri geliyor
- [ ] Rota hesaplama gerçek güzergâhlar ve trafik-aware süreler döndürüyor
- [ ] Browser DevTools → Network'te `maps.googleapis.com` ve `routes.googleapis.com` çağrıları 200 dönüyor
- [ ] Cloud Console → Credentials'ta anahtar kısıtlı görünüyor

---

## 📂 Proje Yapısı

```
web-route-planner/
├── baslat.sh                  # macOS/Linux başlatma scripti
├── baslat.ps1                 # Windows (PowerShell) başlatma scripti
├── README.md                  # bu dosya
├── CALISTIRMA-REHBERI.md      # hızlı çalıştırma rehberi
├── GOOGLE-API-KURULUM-REHBERI.md  # detaylı API kurulum rehberi
├── PROJE-RAPORU.md            # proje raporu (teknik özet)
└── app/                       # uygulamanın tamamı
    ├── package.json
    ├── vite.config.ts         # port 5175 sabit (strictPort)
    ├── .env.example           # env şablonu (commit edilir)
    ├── .env                   # gerçek anahtarların (commit edilmez)
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx            # router
        ├── pages/             # Home, Planner, NasilCalisir, Sss, Hakkinda
        ├── components/
        │   ├── planner/       # LocationField, RouteCard, DeparturePanel, MapView, BottomSheet
        │   ├── home/          # ana sayfa bölümleri
        │   ├── nasil-calisir/
        │   ├── sss/
        │   ├── hakkinda/
        │   └── ui/            # shadcn/ui bileşenleri (50+)
        ├── hooks/
        │   └── usePlanner.ts  # yarış korumalı async orkestrasyon
        ├── lib/               # saf, IO'suz, test edilebilir çekirdek
        │   ├── types.ts       # Place, RouteAlternative, DepartureForecast, PlannerState
        │   ├── geo.ts         # haversine, polyline encode/decode, sentetik yol üretici
        │   ├── format.ts      # "35 dk", "14,2 km", saat formatları (Türkçe)
        │   ├── plannerReducer.ts   # saf state machine
        │   ├── recentSearches.ts
        │   ├── predict/
        │   │   └── trafficModel.ts # ZAMAN SERİSİ MODELİ
        │   ├── routing/
        │   │   ├── RoutingService.ts       # arayüz + factory (getRoutingService)
        │   │   ├── GoogleRoutingService.ts # gerçek Google
        │   │   ├── MockRoutingService.ts   # anahtarsız fallback (22 TR lokasyonu)
        │   │   └── places.ts
        │   └── weather/
        │       └── weatherService.ts       # Google Weather API
        └── test/              # 211 test
```

---

## 🏗️ Mimari

Uygulama katmanlıdır: dış kenarda **UI**, ortada **orkestrasyon**, çekirdekte **saf TypeScript** (IO yok, tamamen test edilebilir).

```
┌──────────────────────────────────────────────────────┐
│  React Bileşenleri (pages / components)              │
│   • /planla — split-view app shell                    │
│   • rota kartları, kalkış paneli, harita             │
└────────────────────────┬─────────────────────────────┘
                         │ hook
┌────────────────────────▼─────────────────────────────┐
│  usePlanner.ts (async orchestration)                 │
│   • yarış korumalı (race condition guard)             │
│   • plannerReducer.ts (saf state machine)            │
│     idle → locations-set → routes-loading             │
│           → routes-ready → forecast-ready             │
└────────────────────────┬─────────────────────────────┘
                         │
┌────────────────────────▼─────────────────────────────┐
│  RoutingService (adapter deseni)                     │
│   ├─ GoogleRoutingService  ← .env'de anahtar varsa   │
│   └─ MockRoutingService    ← yoksa (deterministik)   │
└────────────────────────┬─────────────────────────────┘
                         │ tek canlı ölçüm
┌────────────────────────▼─────────────────────────────┐
│  trafficModel.ts (zaman serisi tahmini)              │
│   • trafficProfile(now) — sabah/akşam pik, hafta sonu│
│   • forecastDurations(base, delay, horizon, step)    │
│   • findBestDeparture() — minimum süreli kalkış      │
│   • EMA yumuşatma + güven skoru                      │
└──────────────────────────────────────────────────────┘
```

### Neden Bu Ayrım?

- **Çekirdek saf** (`lib/`) — `predict/`, `geo.ts`, `format.ts`, `plannerReducer.ts` IO içermez, milisaniyelerde test edilir (211 test, ~76 sn).
- **Adapter deseni** — `RoutingService` arayüzü sayesinde mock ile gerçek servis aynı sözleşmeye uyar; UI kodu değişmeden ikisi arasında geçilir.
- **Yarış koruması** — `usePlanner`, hızlı ardışık aramalarda eski Promise'leri iptal/görmezden gelir; yanlış rotanın tahmini gösterilmez.

### Kota-Dostu Tahmin Stratejisi

Kalkış-zamanı önerisinin API maliyetini düşük tutan tasarım:

```
Tek computeRoutes çağrısı (departureTime = now)
        │
        ▼
   base + delay ölçümü
        │
        ▼
   trafficProfile(t) ile sonraki 288 nokta (6 saat × 5 dk)
        │
        ▼
   forecastDurations() — ölçeklenmiş seri
        │
        ▼
   EMA yumuşatma + güven skoru
        │
        ▼
   findBestDeparture() — "30 dk sonra çık, 7 dk kazan"
```

Tek canlı çağrı → yüzlerce tahmin noktası. Kota bütçesi tahmin sayısıyla değil, kullanıcı başına yaptığığı rota sorgusu sayısıyla ölçeklenir.

---

## 📄 Sayfalar

| URL | İçerik |
|---|---|
| `/` | Animasyonlu hero (canlı "35→28 dk" karşılaştırma kartı), senaryo şeridi, bento özellik grid'i, pinned scroll storytelling, istatistikler, CTA |
| `/planla` | **Asıl uygulama:** split-view; autocomplete'li iki lokasyon inputu, rota kartları, kalkış optimizasyon paneli (öneri rozeti, tahmin grafiği, zaman slider'ı, güven skoru), adım adım navigasyon, mobil bottom-sheet |
| `/nasil-calisir` | Mimari diyagram, WebGL katman demosu (tilt/heading), Routes API parametre tablosu, interaktif tahmin modeli demosu, veri akışı zaman çizelgesi |
| `/sss` | Aramalı SSS accordion + Google API kurulum rehberi (4 API kartı + 6 adımlı timeline) |
| `/hakkinda` | Şehir illüstrasyonlu hero, değerler, zigzag yol haritası, rakamlar, manifesto, iletişim CTA |

**Tasarım dili:** Koyu tema — **cyan** (en hızlı rota/CTA), **violet** (alternatif/tahmin), **amber-red** (trafik), **emerald** (zaman kazancı). Fontlar: Space Grotesk / Inter / JetBrains Mono (latin-ext).

---

## 🧪 Testler

5 kategori, **211 Vitest** + **6 Playwright E2E** testi.

| Kategori | Dosya | Test | Sonuç |
|---|---|---|---|
| Unit (trafficModel, geo, format, reducer, MockService) | 5 | 106 | ✅ 106/106 |
| Integration (usePlanner akışı, planla akışı, SSS arama) | 3 | 24 | ✅ 24/24 |
| Performance (288-nokta forecast ~4ms, 100k haversine ~29ms) | 1 | 7 | ✅ 7/7 |
| Capability / feature-coverage | 1 | 41 | ✅ 41/41 |
| Regresyon (scaffold/sayfa testleri) | 5 | 33 | ✅ 33/33 |
| **Vitest toplam** | **15** | **211** | **✅ 211/211** (~76 sn) |
| **E2E (Playwright, Chromium headless)** | **2** | **6** | ✅ 6/6 (~27 sn) |

E2E senaryoları: ana sayfa yüklenmesi → Kadıköy→Beşiktaş tam akış → rota seçimi + yol tarifi → SSS arama → navbar gezinmesi → mobil bottom-sheet.

### Komutlar

```bash
cd app
npm run test          # Vitest (211 test, ~76 sn)
npm run test:watch    # İzleme modu
npm run test:e2e      # Playwright (önce build alır, 4173'te çalışır)
npm run lint          # ESLint
npm run build         # tsc -b && vite build → app/dist/
```

### Performans Ölçümleri

| Ölçüm | Eşik | Gözlenen |
|---|---|---|
| 288 noktalık tahmin serisi | < 50 ms | ~4 ms |
| En iyi kalkış seçimi | < 5 ms | ~1 ms |
| 100.000 haversine | < 200 ms | ~29 ms |
| 1000 kart format+sort | < 100 ms | ~3 ms |

---

## 🛠️ Teknolojiler

| Katman | Teknoloji |
|---|---|
| **Build** | Vite 7.2.4, TypeScript 5.9 |
| **Framework** | React 19 |
| **Stil** | Tailwind CSS 3.4.19, shadcn/ui (50+ bileşen) |
| **Harita** | `@vis.gl/react-google-maps` (WebGL vektör) |
| **Veri** | Google Routes API, Places API (New), Weather API |
| **Yağmur radarı** | RainViewer (anahtar gerekmez) |
| **Animasyon** | GSAP + ScrollTrigger, Framer Motion, Lenis |
| **Grafik** | Recharts |
| **Form** | React Hook Form + Zod |
| **Test** | Vitest (211), Playwright (6), Testing Library |
| **Font** | Space Grotesk, Inter, JetBrains Mono |

---

## 🩺 Sorun Giderme

| Belirti | Sebep | Çözüm |
|---|---|---|
| `Port 5175 zaten kullanımda` | Önceki sunucu kapanmamış | **mac:** `kill $(lsof -ti :5175)` · **Win:** `Get-NetTCPConnection -LocalPort 5175 \| ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }` |
| Harita gri/boş, `ApiNotActivatedMapError` | Maps JS API etkin değil | Cloud Console → Library → etkinleştir |
| `RefererNotAllowedMapError` | Anahtar kısıtında `http://localhost:5175/*` yok | Credentials → referrer ekle |
| Rota/öneriler sahte görünüyor | `.env` okunamadı, mock moddasın | `app/.env` dosyasını kontrol et, sunucuyu yeniden başlat |
| `npm install` hatası | Node sürümü eski | Node 20+ kur (<https://nodejs.org>) |
| Google anahtarı yeni eklendi, değişmedi | Vite `.env`'i sadece başlangıçta okur | `Ctrl+C` → scripti yeniden çalıştır |
| Routes API 403 `PERMISSION_DENIED` | Routes API etkin değil veya kısıtta yok | API'yi etkinleştir + kısıta ekle |
| Tilt/3D çalışmıyor | Map ID yok veya Raster seçilmiş | Vector Map ID oluştur |
| `REQUEST_DENIED` (Places) | Yanlış API sürümü | **"Places API (New)"** etkinleştirilmeli |
| Hava durumu şeridi görünmüyor | Weather API etkin değil/kısıtta yok | Library'den `Weather API`'yi etkinleştir, birkaç dk bekle |
| Uydu butonu disabled | `VITE_GOOGLE_MAPS_MAP_ID_SATELLITE` boş | Hybrid Map ID oluştur, `.env`'e ekle, Map Tiles API'yi etkinleştir |
| PowerShell script engelleniyor | ExecutionPolicy kısıtlı | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| `.\baslat.ps1` imza hatası | İndirilmiş script blocked | `Unblock-File .\baslat.ps1` |

---

## ❓ SSS

**Anahtar olmadan çalışır mı?**
Evet. `.env` boşsa uygulama otomatik **mock moda** düşer: 22 bilinen Türkiye lokasyonu, haversine × yol katsayısı, saat-bazlı trafik gecikmesiyle gerçekçi ama deterministik veri üretir. UI kodu değişmez. Anahtarı ekleyince gerçek servise geçer.

**Neden port 5175'ten başkası çalışmıyor?**
Google Cloud Console'daki API anahtarı HTTP referrer kısıtı `http://localhost:5175/*` olarak ayarlanmış. Başka portta harita `RefererNotAllowedMapError` verir. `app/vite.config.ts` içinde `strictPort: true` ile sabitlendi. Başka port istiyorsan Console'daki kısıtı da güncellemelisin.

**Backend gerekir mi?**
Hayır. Tamamen frontend — yalnızca Vite dev sunucusu çalışır. Google API çağrıları doğrudan tarayıcıdan yapılır (anahtar referrer kısıtlı olduğu için güvenli).

**Google Cloud ücretsiz mi?**
Her ay ~$200 (10.000 çağrı/SKU) ücretsiz kredi var. Kişisel/demo kullanımı genelde ücretsiz kalır. Üst limit alarmı kurman önerilir.

**Yol tarifi farklı bir ülke için çalışır mı?**
Evet — Google Routes API globaldir. Mock mod yalnızca 22 Türkiye lokasyonunu bilir, ama gerçek mod dünyanın her yerinde çalışır.

**Mobil uygulaması var mı?**
Hayır, web uygulaması. Ancak responsive: mobilde bottom-sheet ile dokunmatik optimize edilmiş.

**API maliyeti nasıl düşük tutuluyor?**
Her rota sorgusu için yalnızca **tek canlı** `computeRoutes` çağrısı yapılır. Gelecek saatlerin tahminleri yerel zaman serisi modeliyle (`trafficModel.ts`) ölçeklenir. Kota, tahmin noktası sayısıyla değil, kullanıcı başına rota sorgusu sayısıyla ölçeklenir.

---

## 🤝 Katkıda Bulunma

Katkılar memnuniyetle karşılanır!

1. Bu repoyu fork'la
2. Feature branch aç: `git checkout -b ozellik/harika-bir-sey`
3. Değişikliklerini commit'le: `git commit -m 'feat: harika bir şey eklendi'`
4. Branch'i push'la: `git push origin ozellik/harika-bir-sey`
5. Pull Request aç

### Katkı Yapmadan Önce

- `cd app && npm run test` ile 211 testin yeşil olduğundan emin ol
- `npm run lint` ile lint temiz olsun
- Yeni özellik için test ekle (mock modda test edilebilir; gerçek Google yolu API anahtarı gerektirir)
- Commit mesajları [Conventional Commits](https://www.conventionalcommits.org/) formatında olsun

### Bilinen İyileştirme Fırsatları

- Rota bazlı **code-splitting** (tek JS chunk şu an 841 kB, gzip 264 kB)
- Duplicate DOM id temizliği (rota kartları desktop + mobil bottom-sheet'te çift render)
- Gerçek trafik geçmişiyle tahmin modeli **kalibrasyonu**
- Roads API ile **snap-to-road**

---

## 📜 Lisans

Bu proje açık kaynaktır. Kullanım koşulları için repodaki `LICENSE` dosyasına bak (yoksa, sahibine ulaş).

**Google Maps API kullanımı**, Google'ın kendi [kullanım koşullarına](https://cloud.google.com/maps-platform/terms) tabidir. Kendi API anahtarını kendin edinmeli ve faturalandırma sorumluluğunu üstlenmelisin.

---

## 📚 Ek Dokümanlar

- **[`CALISTIRMA-REHBERI.md`](CALISTIRMA-REHBERI.md)** — Sıfır makinede ayağa kaldırma rehberi
- **[`GOOGLE-API-KURULUM-REHBERI.md`](GOOGLE-API-KURULUM-REHBERI.md)** — Detaylı Google Maps API kurulumu
- **[`PROJE-RAPORU.md`](PROJE-RAPORU.md)** — Teknik proje raporu (mimari, test sonuçları)

## 🔗 Faydalı Bağlantılar

- [Google Maps Platform](https://mapsplatform.google.com/)
- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript)
- [Routes API](https://developers.google.com/maps/documentation/routes)
- [Places API (New)](https://developers.google.com/maps/documentation/places/web-service)
- [Map IDs](https://developers.google.com/maps/documentation/javascript/map-ids/mapid-over)
- [RainViewer API](https://www.rainviewer.com/api.html)
- [Vite](https://vite.dev/)
- [React 19](https://react.dev/)

---

<div align="center">

**HTG** · Türkçe, akıllı rota planlayıcı

⭐ bu projeyi beğendiysen yıldızla

</div>
