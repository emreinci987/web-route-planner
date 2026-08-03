# YolZeka — Özellik ↔ Test Eşlemesi (Feature Coverage)

Her envanter maddesi için DOM/model üzerinde iz doğrulayan testler.
Dosya bazında kısaltmalar:

- `cap` = `src/test/capability.test.tsx`
- `flow` = `src/test/planner-flow.test.tsx`
- `hook` = `src/test/usePlanner.test.tsx`
- `unit-model` = `src/lib/__tests__/trafficModel.test.ts`
- `unit-reducer` = `src/lib/__tests__/plannerReducer.test.ts`
- `unit-mock` = `src/lib/__tests__/MockRoutingService.test.ts`
- `unit-geo` = `src/lib/__tests__/geo.test.ts`
- `unit-format` = `src/lib/__tests__/format.test.ts`
- `perf` = `src/test/performance.test.ts`
- `sss-int` = `src/test/sss-search.test.tsx`
- `core` = `src/lib/planner-core.test.ts` (mevcut)
- `smoke` = `src/pages/Planner.smoke.test.tsx` (mevcut)
- `info` = `src/test/info-pages.test.tsx` (mevcut)
- `e2e` = `e2e/yolzeka.spec.ts`

## Ana sayfa (/)

| Özellik | Test |
|---|---|
| Hero (h1, alt başlık, canlı karşılaştırma kartı, aria-live) | cap "hero: h1…", cap "ana sayfa hero karşılaştırma kartı aria-live", e2e #1 |
| Bento özellik kartları (harita/rota/tahmin/navigasyon) | cap "bento özellik kartları" |
| Scroll storytelling bölümü | cap "scroll storytelling" |
| İstatistik bandı (4 metrik) | cap "istatistik bandı" |
| Kullanıcı yorumları (3 yorum, blockquote) | cap "kullanıcı yorumları" |
| Kapanış CTA | cap "kapanış CTA bölümü" |

## /planla — Rota Planlayıcı

| Özellik | Test |
|---|---|
| İki lokasyon inputu | cap "iki lokasyon inputu…", smoke, e2e #2 |
| Autocomplete dropdown (combobox/listbox ARIA, sonuçsuz durum) | flow "input → dropdown → seçim", flow "sonuçsuz sorgu", cap "autocomplete combobox/listbox ARIA" |
| Takas (swap) | flow "takas butonu…", hook "swap-locations…", unit-reducer "swap-locations…" |
| Konumumu kullan | cap "iki lokasyon inputu…" (buton varlığı + erişilebilir ad) |
| Rota alternatif kartları (süre/mesafe/trafik rozeti/sparkline) | flow "rota kartları…", e2e #2 |
| Kart sıralama (Önerilen/En hızlı/En kısa) | flow "sıralama menüsü" |
| Harita görünümü (mock SVG / Google fallback) | cap "harita görünümü", smoke, e2e #2 |
| Kalkış-zamanı paneli: öneri rozeti ("kazan") | flow "kalkış-zamanı paneli", e2e #2 |
| ComparePill (şimdi ↔ en iyi karşılaştırma) | flow "kalkış-zamanı paneli" |
| Tahmin grafiği (role=img) | flow "kalkış-zamanı paneli" |
| Zaman slider'ı (grafik/pill senkronu) | flow "zaman slider değişimi…" |
| Güven skoru satırı | flow "kalkış-zamanı paneli" |
| Adım adım navigasyon (Yol tarifi) | flow "adım adım navigasyon paneli", e2e #3 |
| Boş durum (EmptyState + hızlı chip'ler) | cap "boş durum", flow "hızlı chip", smoke |
| Yükleme durumu (skeleton) | hook akışları (routes-loading ara durumu), smoke |
| Hata durumu (toast role=alert, ROUTE_NOT_FOUND) | hook "hata yayılımı" blokları, unit-reducer "hata durumları" |
| Mobil bottom-sheet (snap noktaları) | cap "mobil bottom-sheet", e2e #5 |
| Ulaşım modu seçimi (tablist) | flow "ulaşım modu tablist'i", cap "ulaşım modu seçimi", cap "aria-selected" |
| Rota ayarları (kaçınma switch'leri) | cap "rota ayarları", unit-reducer "set-avoid…" |

## Zaman serisi modeli

| Özellik | Test |
|---|---|
| trafficProfile çift pik / gece dip / hafta sonu | unit-model "trafficProfile" bloğu, core |
| forecastDurations uzunluk/adım/alt sınır/EMA | unit-model "forecastDurations" bloğu, perf |
| findBestDeparture kazanç + eşitlik + boş dizi | unit-model "findBestDeparture" bloğu, core |
| estimateConfidence / isStableForecast / trafficTrendAt | unit-model ilgili bloklar |

## Mock routing service

| Özellik | Test |
|---|---|
| Yer arama (normalizeTr, limit, başlangıç önceliği) | unit-mock "searchKnownPlaces" bloğu, perf |
| Haversine mesafe | unit-geo "haversineMeters", core |
| Alternatif rota üretimi (sayı/sıralama/deterministiklik/tutarlılık) | unit-mock "computeRoutes" bloğu |
| Polyline encode/decode | unit-geo "polyline" bloğu (Google bilinen örneği dahil) |
| Hata yolları (ROUTE_NOT_FOUND, çözümsüz konum) | unit-mock, hook |

## plannerReducer state machine

| Özellik | Test |
|---|---|
| idle → locations-set → routes-loading → routes-ready → forecast-ready | unit-reducer "ana akış", core, hook |
| Hata durumları (search/forecast failure, dismiss, reset) | unit-reducer "hata durumları" |
| Geçersiz aksiyonlar (yok sayma) | unit-reducer "geçersiz / sınır aksiyonlar" |

## /nasil-calisir

| Özellik | Test |
|---|---|
| Katman bölümleri | cap, info |
| Parametre tablosu + kod vitrini + kopyala | cap, info |
| İnteraktif tahmin demosu (gün radiogroup, slider, öneri) | cap, info |
| Zaman çizelgesi (istek → rota → tahmin → ekran) | cap "zaman çizelgesi" |

## /sss

| Özellik | Test |
|---|---|
| API kartları | cap, info, e2e #4 |
| Kurulum timeline (env adımı) | cap, info |
| Aramalı accordion (filtre, boş sonuç, klavye) | sss-int, info, cap a11y, e2e #4 |

## /hakkinda

| Özellik | Test |
|---|---|
| Hero | cap, Hakkinda.test |
| Değerler | cap |
| Roadmap timeline | cap, Hakkinda.test |
| Sayılar | cap |
| Manifesto | cap, Hakkinda.test |
| İletişim CTA | cap, Hakkinda.test |

## Layout / genel

| Özellik | Test |
|---|---|
| Navbar (logo + linkler + doğru href) | cap, app.test |
| Footer | cap "footer" |
| Routing (5 rota smoke) | cap "ROUTE SMOKE" |
| aria-live bölgeleri | cap a11y blokları |
| Klavye erişilebilirliği (accordion roving tabindex, Enter) | cap a11y |
| Reduced motion (useReducedMotion) | cap "useReducedMotion matchMedia…" |

## Performans

| Hedef | Test |
|---|---|
| forecastDurations 288 nokta < 50ms | perf |
| 1000 rota kartı format+sort < 100ms | perf |
| haversine 100k çağrı < 200ms | perf |
| computeRoutes hesaplama < 20ms | perf |
| Bundle boyut raporu | docs/TEST-REPORT.md (assert yok) |

## Bilinen boşluklar / notlar

- Bilinmeyen rota (catch-all) için 404/yönlendirme yok: Layout boş outlet ile render olur. Test envanteri dışı bırakıldı, raporda bug adayı olarak listelendi.
- `LocationField` "Konumumu kullan" gerçek geolocation gerektirir; jsdom'da yalnızca buton varlığı ve erişilebilir ad doğrulanır (E2E'de de gerçek konum izni olmadan davranış sınırlı).
- Google Maps yolu (GoogleRoutingService/GoogleMapView) API anahtarı gerektirir; anahtarsız ortamda mock'a düşülür — Google implementasyonu bu pakette çalıştırılmadı.
