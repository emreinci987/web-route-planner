# YolZeka — Test Raporu

Tarih: 2026-03-12 · Branch: `tests` · Ortam: Node (jsdom) + Chromium headless

## Özet

| Kategori | Dosya | Test | Geçen | Kalan |
|---|---|---|---|---|
| Unit | `src/lib/__tests__/trafficModel.test.ts` | 34 | 34 | 0 |
| Unit | `src/lib/__tests__/geo.test.ts` | 17 | 17 | 0 |
| Unit | `src/lib/__tests__/format.test.ts` | 16 | 16 | 0 |
| Unit | `src/lib/__tests__/plannerReducer.test.ts` | 20 | 20 | 0 |
| Unit | `src/lib/__tests__/MockRoutingService.test.ts` | 19 | 19 | 0 |
| Integration | `src/test/usePlanner.test.tsx` | 9 | 9 | 0 |
| Integration | `src/test/planner-flow.test.tsx` | 11 | 11 | 0 |
| Integration | `src/test/sss-search.test.tsx` | 4 | 4 | 0 |
| Performance | `src/test/performance.test.ts` | 7 | 7 | 0 |
| Capability | `src/test/capability.test.tsx` | 41 | 41 | 0 |
| Mevcut (regresyon) | 5 dosya (`planner-core`, `app`, `info-pages`, `Hakkinda`, `Planner.smoke`) | 33 | 33 | 0 |
| **Vitest toplam** | **15 dosya** | **211** | **211** | **0** |
| E2E (Playwright) | `e2e/yolzeka.spec.ts` + `e2e/mobile.spec.ts` | 6 | 6 | 0 |

Komutlar:
- `npx vitest run` → **15 dosya / 211 test, tamamı yeşil** (~76 sn toplam, test süresi ~56 sn)
- `npx playwright test` → **6/6 yeşil** (~27 sn, production build + `vite preview`)

## Kategori detayları

### A) Unit (106 test, <1 sn)
- **trafficModel**: çift pik profili (sabah 08:00 / akşam 18:15), gece dibi (≥0.05), hafta sonu profili, 0..1 sınırları, determinizm; `forecastDurations` uzunluk/adım/free-flow alt sınırı/EMA bandı/gece yarısı geçişi; `findBestDeparture` kazanç hesabı ("şimdi 35dk → 30dk sonra 28dk = 7dk kazanç" senaryosu birebir), eşitlikte en erken, boş dizi throw, mutasyonsuzluk; `isStableForecast`/`estimateConfidence`/`trafficTrendAt` sınır durumları.
- **geo**: haversine İstanbul–Ankara ~350 km (±%20), antipod, simetri; polyline round-trip + Google dokümanındaki bilinen örnek (`_p~iF~ps|U_...`) hem encode hem decode; boundsOf; syntheticPath uç nokta/determinizm/sıfır-uzunluk.
- **format**: süre/mesafe/saat/gecikme/offset formatları, Türkçe virgül, kenetleme (negatif→0).
- **plannerReducer**: tüm durum geçişleri, hata durumları (search/forecast failure, dismiss, reset), geçersiz aksiyonların yok sayılması, referans korunumu.
- **MockRoutingService**: autocomplete (normalizeTr, limit, öncelik), alternatif sayısı (uzun 3 / kısa 2), süre sıralaması + id normalizasyonu, sabit saatle determinizm, mesafe-süre tutarlılığı, pik vs gece gecikmesi, mod profilleri (yürüme gecikmesi 0), polyline/step bütünlüğü, ROUTE_NOT_FOUND / çözümsüz konum hataları, kaçınma cezaları.

### B) Integration (24 test)
- **usePlanner (9)**: iki yer seç → search → routes-ready → forecast-ready (öneri işaretli), `search(places)` kısayolu, eksik noktada no-op, swap, başka rota seçiminde forecast yenileme, mod değişiminde otomatik yeniden arama, ROUTE_NOT_FOUND/genel hata mesaj eşlemesi, forecast hatasında rota korunumu.
- **Planner sayfası (11)**: input→dropdown→seçim (aria-expanded senkronu), sonuçsuz sorgu, devre dışı submit, rota kartları + trafik rozeti + aria-pressed, DeparturePanel öneri rozeti ("dk bekleyerek X dk kazan" — sabit pik saatiyle deterministik), ComparePill, grafik (role=img), güven satırı, slider değişiminin `aria-valuetext`'i güncellemesi, Yol tarifi paneli, sıralama menüsü, takas, hızlı chip, yürüyüş modu.
- **SSS (4)**: canlı filtre + sayaç, Türkçe/büyük-küçük harf duyarsızlık, boş sonuç + temizleme, filtreliyken accordion.

### C) Performance (7 test, ~120 ms toplam)
| Ölçüm | Eşik | Gözlenen |
|---|---|---|
| forecastDurations 288 nokta (24 sa × 5 dk) | < 50 ms | ~4 ms |
| findBestDeparture 289 nokta | < 5 ms | ~1 ms |
| haversine 100.000 çağrı | < 200 ms | ~29 ms |
| 1000 rota kartı format+sort | < 100 ms | ~3 ms |
| computeRoutes hesaplama (latency hariç) | < 20 ms | ~4 ms |
| searchKnownPlaces 1000 sorgu | < 100 ms | <100 ms |
| syntheticPath+encodePolyline ×1000 | < 200 ms | ~19 ms |

**Bundle boyut raporu** (`npm run build`, assert yok):
- `dist/assets/index-*.js`: **841.69 kB** (gzip: 264.61 kB) — tek chunk, Vite ">500 kB" uyarısı veriyor (code-splitting önerisi; izleme amaçlı raporlandı)
- `dist/assets/index-*.css`: 109.19 kB (gzip: 18.18 kB)
- `dist/index.html`: 1.29 kB

### D) Capability / Feature-coverage (41 test)
- Route smoke: `/`, `/planla`, `/nasil-calisir`, `/sss`, `/hakkinda` (5 test).
- Feature checklist: envanterdeki her özellik için ayrı `it` (ana sayfa 6, planlayıcı 7, nasıl-çalışır 4, SSS 3, hakkında 6, layout 3) — eksik feature kendi fail mesajıyla raporlanır.
- A11y spot-check: aria-live bölgeleri (hero kart, planner header), accordion roving-tabindex + Enter, tab aria-selected, ikon buton erişilebilir adları, `useReducedMotion` matchMedia yansıması.
- Eşleme tablosu: `docs/FEATURE-COVERAGE.md` (tüm envanter ↔ test).

### E) E2E (6 test, Playwright 1.61.0, Chromium 149 headless)
| # | Senaryo | Durum |
|---|---|---|
| 1 | Ana sayfa: title + hero + navbar | ✅ |
| 2 | /planla: iki lokasyon (Kadıköy→Beşiktaş), rota kartları, kalkış önerisi, ComparePill, grafik, güven, slider, mock harita | ✅ |
| 3 | Rota kartı seçimi → adım adım navigasyon güncellenir | ✅ |
| 4 | /sss arama: filtre + sayaç + boş sonuç | ✅ |
| 5 | Navbar ile sayfalar arası gezinme | ✅ |
| 6 | Mobil (Pixel 7): bottom-sheet snap döngüsü + chip ile rota akışı | ✅ |

**Playwright kurulum notu**: `npx playwright install chromium --with-deps` sudo gerektirdiğinden başarısız oldu; `--with-deps`'siz indirme de zaman aşımına uğradı. Ancak sistemde önbelleğe alınmış Chromium build 1228 vardı — bu build'i kullanan `@playwright/test@1.61.0`'a sabitlenerek (sistem libs uyumlu, launch doğrulandı) E2E koşuldu. `npm run test:e2e` script'i eklendi.

## Bulunan bug'lar / gözlemler (uygulama koduna dokunulmadı)

1. **[Orta] Duplicate DOM id**: RouteCard id'leri her iki panelde (desktop aside + mobil bottom-sheet) aynen tekrarlanıyor (`id="route-card-route-0"` × 2). HTML id benzersizliği bozuluyor; `document.getElementById` ve id tabanlı hedefleme yanlış elemana gidebilir. (jsdom + Playwright ile doğrulandı.)
2. **[Düşük] Catch-all route yok**: Bilinmeyen URL (`/boyle-bir-sayfa-yok`) 404/yönlendirme yerine boş içerikli Layout render ediyor (Navbar+Footer, sayfa yok).
3. **[Kozmetik] RouteCard id çift prefix**: `id={`route-card-${route.id}`}` ve `route.id='route-0'` → `route-card-route-0`.
4. **[Bilgi] `formatDelay(30)` = `"+1 dk"`**: `Math.round(0.5)=1` davranışı; bug değil, test beklentisi buna göre yazıldı.
5. **[Bilgi] SSS araması soru+cevap içeriğinde çalışıyor**: "kota" sorgusu "Ücretli mi?" sorusunu da döndürüyor (cevabında kota geçiyor) — mevcut testlerin de doğruladığı beklenen davranış.

## Altyapı değişiklikleri (uygulama kodu değişmedi)

- `src/test/setup.ts`: jsdom'da eksik `Element.prototype.scrollIntoView` polyfill'i (mevcut konvansiyona uygun).
- `vite.config.ts`: vitest `exclude`'a `e2e/**` eklendi (Playwright spec'leri vitest'te koşmasın diye).
- `playwright.config.ts`: `vite preview` (production build) webServer, desktop + mobil (Pixel 7) projeleri.
- devDependency: `@playwright/test@1.61.0`.
- `package.json`: `test:e2e` script'i.

## Coverage özeti

Özellik bazlı kapsama `docs/FEATURE-COVERAGE.md` tablosunda: envanterdeki tüm başlıklar (ana sayfa bölümleri, planlayıcı akışının tamamı, zaman serisi modeli, mock servis, reducer, bilgi sayfaları, layout, a11y, reduced-motion) en az bir otomatik testle eşleşti. Bilinen kasıtlı boşluklar: gerçek geolocation ("Konumumu kullan" buton varlığı testli, gerçek izin akışı değil), Google Maps yolu (API anahtarı gerektirir; anahtarsız ortamda mock'a düşülüyor).
