export interface ApiUsageSnapshot {
  total: number
}

type Listener = (snapshot: ApiUsageSnapshot) => void

let total = 0
const listeners = new Set<Listener>()
let fetchWrapped = false

function emit() {
  const snapshot = { total }
  listeners.forEach((fn) => fn(snapshot))
}

export function getApiUsage(): ApiUsageSnapshot {
  return { total }
}

export function resetApiUsage() {
  total = 0
  emit()
}

export function subscribeApiUsage(fn: Listener): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url
  return String(input)
}

/** Google / RainViewer REST — Vite ve aynı-origin varlıkları sayılmaz. */
export function isSessionApiRequest(url: string): boolean {
  try {
    const base = typeof location !== 'undefined' ? location.href : 'http://localhost/'
    const host = new URL(url, base).hostname
    return host.endsWith('googleapis.com') || host.endsWith('rainviewer.com')
  } catch {
    return false
  }
}

export function recordApiRequest(url: string) {
  if (!isSessionApiRequest(url)) return
  total += 1
  emit()
}

/** Idempotent: window.fetch'i bir kez sarar. */
export function installApiUsageFetch() {
  if (fetchWrapped || typeof fetch !== 'function') return
  fetchWrapped = true
  const original = fetch
  const wrapped: typeof fetch = (input, init) => {
    recordApiRequest(requestUrl(input))
    return original(input, init)
  }
  globalThis.fetch = wrapped
}
