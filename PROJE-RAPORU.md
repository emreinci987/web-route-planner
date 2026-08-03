# YolZeka — Proje Raporu

**Tarih:** 2026-08-03
**Proje:** YolZeka — Akıllı rota planlayıcı ve "ne zaman çıkmalıyım?" asistanı
**Durum:** Tamamlandı — 211/211 unit+integration+performance+capability testi ve 6/6 E2E testi yeşil, production build başarılı.

---

## 1. Proje Özeti

Kullanıcının iki lokasyon girdiği, alternatif güzergâhların WebGL vektör harita üzerinde listelendiği ve bir **zaman serisi tahmin modeli** ile "şimdi çıkarsan 35 dk, 30 dk sonra çıkarsan 28 dk — 7 dk kazanırsın" tarzı **akıllı kalkış-zamanı önerisi** sunan Türkçe web uygulaması.

Rota ve navigasyon verisi **Google Maps Platform API'leri** (Maps JavaScript API, Routes API, Places API) ile çalışacak şekilde tasarlandı; API anahtarı henüz tanımlı olmadığından uygulama anahtarsız ortamda otomatik olarak **gerçekçi bir mock servise** düşüyor (anahtar `.env`'e eklenince kod değişmeden gerçek Google servisine geçiyor).

## 2. Mimari

**Tech stack:** Node.js 20 · Vite 7.2.4 · React 19 + TypeScript · Tailwind CSS 3.4.19 · shadcn/ui · GSAP + ScrollTrigger · Framer Motion · Lenis · @vis.gl/react-google-maps

### Katmanlar

```
src/
├── lib/                          # Saf, IO'suz, test edilebilir çekirdek
│   ├── types.ts                  # Place, RouteAlternative, DepartureForecast, PlannerState
│   ├── geo.ts                    # haversine, polyline encode/decode, bounds, sentetik yol üretici
│   ├── format.ts                 # "35 dk", "14,2 km", saat/g offset formatları (Türkçe)
│   ├── predict/trafficModel.ts   # ZAMAN SERİSİ MODELİ (aşağıda)
│   ├── routing/RoutingService.ts # RoutingService arayüzü + Google/Mock implementasyonları + factory
│   └── plannerReducer.ts         # Saf state machine: idle → locations-set → routes-loading → routes-ready → forecast-ready
├── hooks/usePlanner.ts           # Yarış korumalı async orkestrasyon
├── components/planner/           # LocationField, RouteCard, DeparturePanel, DepartureChart, MapView, BottomSheet...
├── components/{home,nasil-calisir,sss,hakkinda}/  # Sayfa bileşenleri
└── pages/                        # Home, Planner, NasilCalisir, Sss, Hakkinda
```

### Rota servisi (adapter deseni)

- `RoutingService` arayüzü: `autocomplete()`, `computeRoutes()`, `computeDepartureForecast()`.
- `GoogleRoutingService`: Places Autocomplete + Routes API v2 (`computeRoutes`, `departureTime` + trafik-aware süreler). Anahtar `VITE_GOOGLE_MAPS_API_KEY`, Map ID `VITE_GOOGLE_MAPS_MAP_ID` ortam değişkenlerinden.
- `MockRoutingService`: 22 bilinen Türkiye lokasyonu, haversine × yol katsayısı, saat-bazlı trafik gecikmesi, 2–3 alternatif rota, sentetik polyline + adım adım talimatlar. Deterministik (testlerde enjekte edilebilir saat).
- `getRoutingService()` factory: anahtar varsa Google, yoksa Mock döner.

### Zaman serisi tahmin modeli (`trafficModel.ts`)

- `trafficProfile(date)` — günün saati + haftanın günü bazlı 0..1 yoğunluk katsayısı; sabah (07:30–09:30) ve akşam (17:00–19:30) çift pik, hafta sonu ayrı profil.
- `forecastDurations(base, delay, now, horizon, step)` — ileriye dönük her kalkış zamanı için profile göre ölçeklenmiş süre + EMA yumuşatma.
- `findBestDeparture(forecasts)` — minimum süreli kalkışı bulur, "şimdi"ye göre kazancı hesaplar; eşitlikte en erken kalkışı seçer; negatif kazanç üretmez.
- Yardımcılar: `estimateConfidence`, `isStableForecast`, `trafficTrendAt` (güven skoru ve trend okları için).
- Google modunda kota maliyetini düşürmek için tek canlı Routes API ölçümü alınır; gelecek saatler yerel modelle ölçeklenir.

## 3. Sayfalar

| Route | İçerik |
|---|---|
| `/` | Animasyonlu hero (canlı "35→28 dk" karşılaştırma kartı), senaryo şeridi, bento özellik grid'i, pinned scroll storytelling, istatistikler, yorumlar, CTA |
| `/planla` | **Uygulamanın kalbi:** split-view app shell; autocomplete'li iki lokasyon inputu (takas, son aramalar, konumumu kullan), rota alternatif kartları (süre/mesafe/trafik rozeti/sparkline, sıralama, harita highlight senkronu), kalkış optimizasyon paneli (öneri rozeti, ComparePill, tahmin grafiği + zaman slider + güven skoru), adım adım navigasyon, mobil bottom-sheet, tüm boş/yükleme/hata durumları |
| `/nasil-calisir` | Mimari diyagram, WebGL katman demosu (tilt/heading), Routes API parametre tablosu + kod vitrini, interaktif tahmin modeli demosu, veri akışı zaman çizelgesi |
| `/sss` | Aramalı SSS accordion + "Hangi Google API'leri gerekli?" rehberi (4 API kartı + 6 adımlı kurulum timeline) |
| `/hakkinda` | Şehir illüstrasyonlu hero, değerler, zigzag yol haritası, rakamlar, manifesto, iletişim CTA |

**Tasarım dili:** Koyu tema "karanlık harita + neon rota" — cyan (en hızlı rota/CTA), violet (alternatif/tahmin), amber-red (trafik), emerald (zaman kazancı). Space Grotesk / Inter / JetBrains Mono (latin-ext). Tüm animasyonlarda `prefers-reduced-motion` desteği.

## 4. Test Sonuçları

Kullanıcının talep ettiği sırayla: **unit → integration → performance → capability → E2E**.

| Kategori | Dosya | Test | Sonuç |
|---|---|---|---|
| Unit (trafficModel, geo, format, plannerReducer, MockRoutingService) | 5 | 106 | ✅ 106/106 |
| Integration (usePlanner akışı, planner sayfa akışı, SSS arama) | 3 | 24 | ✅ 24/24 |
| Performance (288-nokta forecast ~4ms, 100k haversine ~29ms vb.) | 1 | 7 | ✅ 7/7 |
| Capability / feature-coverage (5 route smoke + envanterin her maddesi + a11y) | 1 | 41 | ✅ 41/41 |
| Regresyon (scaffold/sayfa testleri) | 5 | 33 | ✅ 33/33 |
| **Vitest toplam** | **15** | **211** | **✅ 211/211** (~76 sn) |
| **E2E (Playwright, production build + Chromium headless)** | **2** | **6** | **✅ 6/6** (~27 sn) |

E2E senaryoları: ana sayfa yüklenmesi; Kadıköy→Beşiktaş tam akış (autocomplete → rota kartları → kalkış önerisi → slider → grafik); rota seçimi → yol tarifi; SSS arama; navbar gezinmesi; mobil bottom-sheet.

Detaylar: repo içinde `docs/TEST-REPORT.md` ve özellik↔test eşlemesi `docs/FEATURE-COVERAGE.md`.

### Performance ölçümleri (gözlenen)

| Ölçüm | Eşik | Gözlenen |
|---|---|---|
| 288 noktalık tahmin serisi | < 50 ms | ~4 ms |
| En iyi kalkış seçimi | < 5 ms | ~1 ms |
| 100.000 haversine | < 200 ms | ~29 ms |
| 1000 kart format+sort | < 100 ms | ~3 ms |

## 5. Bilinen Sınırlar ve İyileştirme Fırsatları

1. **[Orta] Duplicate DOM id:** Rota kartları desktop paneli ve mobil bottom-sheet'te çift render edildiğinden aynı `id` iki kez üretiliyor (fonksiyonel etki yok, HTML geçerliliği ve id tabanlı hedefleme etkilenebilir).
2. **[Kozmetik]** Rota kartı id'lerinde çift prefix (`route-card-route-0`).
3. **Bundle boyutu:** Tek JS chunk 841.7 kB (gzip 264.6 kB) — rota bazlı code-splitting ile iyileştirilebilir.
4. **Kasıtlı kapsama boşlukları:** Gerçek geolocation izin akışı ve Google Maps yolu test edilmedi (API anahtarı gerektirir; mock yol tamamen testli). Anahtar eklendiğinde `GoogleRoutingService` için canlı smoke testi önerilir.
5. **Not:** Catch-all route eksikliği testlerden sonra giderildi (`*` → ana sayfaya yönlendirme).

## 6. Geliştirme Süreci (Özet)

Çok ajanlı (swarm) iş akışıyla geliştirildi: tasarım ajanı (6 tasarım dokümanı) → scaffold ajanı (altyapı + ana sayfa + 8 üretilmiş medya asseti) → 3 paralel sayfa ajanı (planlayıcı / bilgi sayfaları / hakkında) → test ajanı (5 kategori, 217 test) → ana ajan merge + route bağlama + build gate.

## 7. Sonraki Adımlar

1. Google Cloud'da API anahtarı alıp `.env`'e eklemek (ayrıntılar: `GOOGLE-API-KURULUM-REHBERI.md`) — uygulama otomatik olarak gerçek Google verisine geçer.
2. Duplicate DOM id düzeltmesi ve rota bazlı code-splitting.
3. (Opsiyonel) Gerçek trafik geçmişiyle model kalibrasyonu; Roads API ile snap-to-road.
