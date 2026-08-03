import '@testing-library/jest-dom/vitest'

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
