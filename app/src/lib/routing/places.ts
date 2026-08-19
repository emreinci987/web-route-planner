import { haversineMeters } from '../geo'
import type { LatLng, Place } from '../types'

/** Bilinen bir mahalleye yapışma eşiği (mock reverse-geocode) */
export const MAP_SNAP_METERS = 1500

/** Haritadan seçilen nokta — isim yoksa koordinat etiketi */
export function placeFromLatLng(latLng: LatLng, extras?: Partial<Pick<Place, 'name' | 'address' | 'kind' | 'id'>>): Place {
  const lat = Number(latLng.lat.toFixed(5))
  const lng = Number(latLng.lng.toFixed(5))
  const coords = `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  return {
    id: extras?.id ?? `map-${lat}-${lng}`,
    name: extras?.name ?? 'Seçilen konum',
    address: extras?.address ?? coords,
    latLng: { lat: latLng.lat, lng: latLng.lng },
    kind: extras?.kind ?? 'address',
  }
}

/** Tıklanan noktaya en yakın bilinen yer; eşik dışıysa null */
export function nearestKnownPlace(latLng: LatLng, maxMeters = MAP_SNAP_METERS): Place | null {
  let best: Place | null = null
  let bestD = Infinity
  for (const p of KNOWN_PLACES) {
    if (!p.latLng) continue
    const d = haversineMeters(latLng, p.latLng)
    if (d < bestD) {
      bestD = d
      best = p
    }
  }
  if (!best || bestD > maxMeters) return null
  return best
}

/**
 * MockRoutingService'in bildiği yerler — İstanbul / Ankara / İzmir odaklı
 * bilinen noktalar (ad + koordinat). Deterministik autocomplete buradan beslenir.
 */
export const KNOWN_PLACES: Place[] = [
  // İstanbul
  { id: 'ist-kadikoy', name: 'Kadıköy', address: 'Caferağa, Kadıköy/İstanbul', latLng: { lat: 40.9903, lng: 29.0244 }, kind: 'neighborhood' },
  { id: 'ist-besiktas', name: 'Beşiktaş', address: 'Sinanpaşa, Beşiktaş/İstanbul', latLng: { lat: 41.0422, lng: 29.0067 }, kind: 'neighborhood' },
  { id: 'ist-atasehir', name: 'Ataşehir', address: 'Barbaros, Ataşehir/İstanbul', latLng: { lat: 40.9833, lng: 29.1167 }, kind: 'neighborhood' },
  { id: 'ist-ist-havalimani', name: 'İstanbul Havalimanı', address: 'Arnavutköy/İstanbul', latLng: { lat: 41.2753, lng: 28.7519 }, kind: 'airport' },
  { id: 'ist-taksim', name: 'Taksim Meydanı', address: 'Gümüşsuyu, Beyoğlu/İstanbul', latLng: { lat: 41.0369, lng: 28.985 }, kind: 'address' },
  { id: 'ist-uskudar', name: 'Üsküdar', address: 'Mimar Sinan, Üsküdar/İstanbul', latLng: { lat: 41.0227, lng: 29.017 }, kind: 'neighborhood' },
  { id: 'ist-bakirkoy', name: 'Bakırköy', address: 'Zeytinlik, Bakırköy/İstanbul', latLng: { lat: 40.9819, lng: 28.8772 }, kind: 'neighborhood' },
  { id: 'ist-levent', name: 'Levent', address: 'Levent, Beşiktaş/İstanbul', latLng: { lat: 41.078, lng: 29.013 }, kind: 'business' },
  { id: 'ist-saw', name: 'Sabiha Gökçen Havalimanı', address: 'Pendik/İstanbul', latLng: { lat: 40.8986, lng: 29.3092 }, kind: 'airport' },
  { id: 'ist-sultanahmet', name: 'Sultanahmet', address: 'Sultan Ahmet, Fatih/İstanbul', latLng: { lat: 41.0054, lng: 28.9768 }, kind: 'address' },
  { id: 'ist-maslak', name: 'Maslak', address: 'Maslak, Sarıyer/İstanbul', latLng: { lat: 41.1086, lng: 29.0213 }, kind: 'business' },
  { id: 'ist-maltepe', name: 'Maltepe', address: 'Zümrütevler, Maltepe/İstanbul', latLng: { lat: 40.9357, lng: 29.1307 }, kind: 'neighborhood' },
  // Ankara
  { id: 'ank-kizilay', name: 'Kızılay', address: 'Kızılay, Çankaya/Ankara', latLng: { lat: 39.92, lng: 32.854 }, kind: 'neighborhood' },
  { id: 'ank-cankaya', name: 'Çankaya', address: 'Çankaya/Ankara', latLng: { lat: 39.891, lng: 32.863 }, kind: 'neighborhood' },
  { id: 'ank-ulus', name: 'Ulus', address: 'Ulus, Altındağ/Ankara', latLng: { lat: 39.9417, lng: 32.855 }, kind: 'neighborhood' },
  { id: 'ank-anitkabir', name: 'Anıtkabir', address: 'Mebusevleri, Çankaya/Ankara', latLng: { lat: 39.925, lng: 32.8369 }, kind: 'address' },
  { id: 'ank-esenboga', name: 'Esenboğa Havalimanı', address: 'Çubuk/Ankara', latLng: { lat: 40.1281, lng: 32.9951 }, kind: 'airport' },
  // İzmir
  { id: 'izm-konak', name: 'Konak', address: 'Konak/İzmir', latLng: { lat: 38.4189, lng: 27.1287 }, kind: 'neighborhood' },
  { id: 'izm-alsancak', name: 'Alsancak', address: 'Alsancak, Konak/İzmir', latLng: { lat: 38.4333, lng: 27.144 }, kind: 'neighborhood' },
  { id: 'izm-karsiyaka', name: 'Karşıyaka', address: 'Karşıyaka/İzmir', latLng: { lat: 38.4627, lng: 27.108 }, kind: 'neighborhood' },
  { id: 'izm-bornova', name: 'Bornova', address: 'Bornova/İzmir', latLng: { lat: 38.4697, lng: 27.221 }, kind: 'neighborhood' },
  { id: 'izm-adb', name: 'Adnan Menderes Havalimanı', address: 'Gaziemir/İzmir', latLng: { lat: 38.2924, lng: 27.157 }, kind: 'airport' },
]

/** Türkçe duyarlı normalize (ı→i, İ→i, aksan sadeleştirme) */
export function normalizeTr(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim()
}

export function searchKnownPlaces(query: string, limit = 6): Place[] {
  const q = normalizeTr(query)
  if (q.length < 2) return []
  const starts: Place[] = []
  const contains: Place[] = []
  for (const p of KNOWN_PLACES) {
    const name = normalizeTr(p.name)
    const addr = normalizeTr(p.address)
    if (name.startsWith(q)) starts.push(p)
    else if (name.includes(q) || addr.includes(q)) contains.push(p)
  }
  return [...starts, ...contains].slice(0, limit)
}
