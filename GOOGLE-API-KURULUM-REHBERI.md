# Google Maps Platform — API Kurulum Rehberi

YolZeka'nın gerçek rota/trafik verisiyle çalışması için gereken Google API'leri ve adım adım edinme kılavuzu. (Bu rehberin arayüzdeki karşılığı uygulamada `/sss` sayfasında da mevcuttur.)

---

## 1. Hangi API'ler Gerekli?

| API | Zorunluluk | Ne İçin Kullanılıyor |
|---|---|---|
| **Maps JavaScript API** | ✅ Zorunlu | WebGL vektör haritanın tarayıcıda render edilmesi (koyu stil, tilt/3D, marker'lar, trafik katmanı) |
| **Routes API** | ✅ Zorunlu | `computeRoutes` — iki nokta arası alternatif güzergâhlar, `departureTime` ile trafik-aware süre tahminleri (kalkış-zamanı önerisinin veri kaynağı) |
| **Places API (New)** | ✅ Zorunlu | Lokasyon inputlarında otomatik tamamlama (`places:autocomplete`) ve seçilen yerin koordinata çözümlenmesi (`places/{id}`). Uygulama **REST (New)** uçlarını kullanır — legacy "Places API" yeterli değildir, Console'da **"Places API (New)"** etkin olmalı |
| **Weather API** | 🔶 Opsiyonel | Seçilen başlangıç/varış noktalarının güncel hava durumu (`currentConditions:lookup`). Etkin değilse hava durumu şeridi kendini gizler, uygulama normal çalışır |
| **Roads API** | 🔶 Opsiyonel | Snap-to-road — çizilen rotanın gerçek yol geometrisine oturtulması (görsel iyileştirme) |

> **API gerektirmeyen özellikler:** Haritadaki **yağmur radarı katmanı** Google API'si kullanmaz — ücretsiz [RainViewer](https://www.rainviewer.com/api.html) tile servisiyle çalışır (anahtar gerekmez). Trafik katmanı Maps JavaScript API'ye dahildir, zoom/tilt kontrolleri ek API gerektirmez.

> **Not:** Maps JavaScript API için mutlaka bir **Map ID** gerekir — WebGL vektör harita (tilt, heading, 3D) ve koyu harita stili ancak Map ID ile etkinleşir.

## 2. Adım Adım Kurulum

### Adım 1 — Google Cloud projesi oluştur
1. https://console.cloud.google.com adresine Google hesabınla giriş yap.
2. Üstteki proje seçiciden **"New Project"** → isim ver (örn. `yolzeka`) → **Create**.

### Adım 2 — Faturalandırma hesabı bağla
1. Sol menü → **Billing** → **Link a billing account**.
2. Kart bilgisi gerekir ancak Google Maps Platform her ay **10.000 ücretsiz SKU çağrısı** kredisi verir (Essentials katmanı); kişisel/demo kullanımı genelde ücretsiz kalır. Ücretsiz kota aşımında ücretlendirme olmaması için bütçe alarmı kurman önerilir (Adım 5).

### Adım 3 — API'leri etkinleştir
Sol menü → **APIs & Services** → **Library** → sırayla ara ve **Enable** de:
- `Maps JavaScript API`
- `Routes API`
- `Places API (New)`
- (Opsiyonel) `Weather API`
- (Opsiyonel) `Roads API`


### Adım 4 — API anahtarı oluştur ve KISITLA (önemli!)
1. **APIs & Services** → **Credentials** → **Create Credentials** → **API key**.
2. Oluşan anahtara tıkla → **Restrict key**:
   - **Application restrictions:** `HTTP referrers (web sites)` → sitenin domainlerini ekle (geliştirme için `http://localhost:*`, yayın için kendi domainin `https://senindomain.com/*`).
   - **API restrictions:** `Restrict key` → sadece yukarıdaki 3–4 API'yi seç.
3. **Save.** Kısıtlama yapılmazsa anahtar çalınıp başkalarının kotanı tüketmesi riski vardır.

### Adım 5 — Kota ve bütçe alarmı
1. **APIs & Services** → her API → **Quotas** — günlük limitleri gözden geçir.
2. **Billing** → **Budgets & alerts** → örn. 5 USD eşiğinde e-posta alarmı kur.

### Adım 6 — Map ID oluştur (WebGL vektör harita için)
1. Sol menü → **Maps** (Maps Management) → **Map Management** → **Create Map ID**.
2. Map type: **JavaScript** → **Vector** (Raster DEĞİL — tilt/3D vektörde çalışır).
3. İsteğe bağlı: **Map Styles** bölümünden koyu bir stil oluşturup Map ID'ye bağla (uygulama stil yoksa da çalışır, kendi koyu fallback stilini kullanır).
4. Oluşan **Map ID** değerini kopyala.

### Adım 6b (opsiyonel) — Uydu 3D için Hybrid Map ID
Rota planlayıcıda "Uydu" modunu photorealistic 3D çalıştırmak için:
1. **Maps** → **Map Styles** → **Create Style** → **Hybrid** (veya Satellite) template.
2. Stil kaydet → **Map Management** → **Create Map ID** → yine JavaScript + Vector, ama az önceki Hybrid stiline bağlı.
3. Bu Map ID'yi `.env`'de `VITE_GOOGLE_MAPS_MAP_ID_SATELLITE` olarak ekle.
4. **Map Tiles API** etkin olmalı (Cloud Console → APIs & Services → Library → "Map Tiles API" → Enable).

> Boş bırakılırsa Uydu butonu disabled görünür; mevcut vector Map ID ile 2D ve 3D vektör modları çalışmaya devam eder.

### Adım 7 — Anahtarları projeye ekle
Proje kökünde `.env` dosyası oluştur (veya mevcut `.env`'e ekle):

```env
VITE_GOOGLE_MAPS_API_KEY=AIza...senin_anahtarin
VITE_GOOGLE_MAPS_MAP_ID=senin_map_id_n
VITE_GOOGLE_MAPS_MAP_ID_SATELLITE=opsiyonel_hybrid_map_id
```

Sonra uygulamayı yeniden build et / başlat. `getRoutingService()` factory'si anahtarı görünce otomatik olarak **Google servislerine** geçer; anahtar yoksa mock servis çalışmaya devam eder. Kod değişikliği gerekmez.

## 3. Doğrulama Kontrol Listesi

- [ ] Harita gerçek Google WebGL haritası olarak yükleniyor (mock SVG harita yerine)
- [ ] Lokasyon inputlarında gerçek Places autocomplete önerileri geliyor
- [ ] Rota hesaplama gerçek güzergâhlar ve trafik-aware süreler döndürüyor
- [ ] Browser DevTools → Network'te `maps.googleapis.com` ve `routes.googleapis.com` çağrıları 200 dönüyor
- [ ] Cloud Console → Credentials'ta anahtar kısıtlı görünüyor

## 4. Sık Karşılaşılan Hatalar

| Hata / Belirti | Sebep | Çözüm |
|---|---|---|
| Harita gri/boş, console'da `ApiNotActivatedMapError` | Maps JS API etkin değil | Adım 3'ü kontrol et |
| `RefererNotAllowedMapError` | HTTP referrer kısıtına domain eklenmemiş | Credentials'ta site domainini ekle |
| Routes API 403 `PERMISSION_DENIED` | Routes API etkin değil veya anahtar kısıtında eksik | API'yi etkinleştir + kısıta ekle |
| Tilt/3D çalışmıyor | Map ID yok veya Raster seçilmiş | Vector Map ID oluştur, env'e ekle |
| `REQUEST_DENIED` (Places) | Places API yeni Console'da "Places API (New)" olarak listelenir | "Places API (New)"i etkinleştir — uygulama REST (New) uçlarını kullanır |
| Hava durumu şeridi görünmüyor | Weather API etkin değil | Library'den `Weather API`yi etkinleştir (birkaç dakika yayılma süresi olabilir) |
| Fatura sürprizi | Kısıtsız anahtar / alarm yok | Adım 4 ve 5'i uygula |

## 5. Fiyatlandırma Özeti (2026 itibarıyla, güncel fiyatlar için resmi sayfaya bak)

- Google Maps Platform SKU bazlı ücretlendirir; her SKU için aylık cömert bir **ücretsiz çağrı katmanı** (Essentials'da SKU başına ~10.000 çağrı/ay) vardır.
- Kalkış-zamanı önerisi kota dostu tasarlandı: her senaryo için Routes API'ye **tek canlı çağrı** yapılır; gelecek saat tahminleri yerel zaman serisi modeliyle ölçeklenir (kodda `trafficModel.ts`).
- Resmi fiyatlandırma: https://mapsplatform.google.com/pricing/

## 6. Resmi Dokümanlar

- Maps JavaScript API: https://developers.google.com/maps/documentation/javascript
- Routes API (computeRoutes): https://developers.google.com/maps/documentation/routes
- Places API: https://developers.google.com/maps/documentation/places/web-service
- Map ID / Cloud-based styling: https://developers.google.com/maps/documentation/javascript/map-ids/mapid-over
