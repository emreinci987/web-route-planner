import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// Testler her ortamda mock modda koşmalı — yerel .env'deki gerçek anahtar
// testleri Google moduna kaydırmasın (jsdom'da Google haritası yüklenemez)
vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '')
vi.stubEnv('VITE_GOOGLE_MAPS_MAP_ID', '')

// Node 24+ globalThis'te kırık bir localStorage getter'ı taşır (--localstorage-file
// olmadan undefined döner) ve jsdom'un Storage'ını gölgeler → bellek-içi polyfill kur
const storageBroken = (() => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage?.clear !== 'function'
  } catch {
    return true
  }
})()
if (typeof window !== 'undefined' && storageBroken) {
  class MemoryStorage {
    private map = new Map<string, string>()
    get length() {
      return this.map.size
    }
    clear() {
      this.map.clear()
    }
    getItem(key: string) {
      return this.map.has(key) ? this.map.get(key)! : null
    }
    key(index: number) {
      return [...this.map.keys()][index] ?? null
    }
    removeItem(key: string) {
      this.map.delete(key)
    }
    setItem(key: string, value: string) {
      this.map.set(key, String(value))
    }
  }
  try {
    delete (globalThis as { localStorage?: unknown }).localStorage
  } catch {
    /* tanımlı değilse geç */
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
    writable: true,
  })
}

// jsdom eksikleri — bileşenler IntersectionObserver / matchMedia / scrollTo kullanır
class IO {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}
if (typeof window !== 'undefined') {
  if (!window.IntersectionObserver) {
    // @ts-expect-error jsdom polyfill
    window.IntersectionObserver = IO
  }
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
  }
  // jsdom scrollTo'yu tanımlar ama "not implemented" fırlatır — koşulsuz ez
  window.scrollTo = () => {}
  // jsdom scrollIntoView'u hiç tanımlamaz — rota kartı seçiminde çağrılıyor
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {}
  }
  if (!window.ResizeObserver) {
    window.ResizeObserver = IO as unknown as typeof window.ResizeObserver
  }
}
