import { expect, test, type Page } from '@playwright/test'

/**
 * YolZeka E2E senaryoları (desktop) — production build + vite preview.
 * Servis tarafı mock (API anahtarı yok) — deterministik mock routing devrede.
 * Latency: computeRoutes ~450ms, forecast ~200ms; expect timeout'ları buna göre.
 */

/** aside (desktop panel) içinde autocomplete ile yer seç */
async function pickPlace(page: Page, placeholder: string, query: string, optionName: string) {
  const panel = page.getByTestId('planner-panel')
  const input = panel.getByPlaceholder(placeholder)
  await input.click()
  await input.fill(query)
  const option = panel.getByRole('option', { name: new RegExp(optionName) })
  await expect(option.first()).toBeVisible()
  await option.first().click()
  await expect(input).toHaveValue(optionName)
}

/** Kadıköy → Beşiktaş araması yap, sonuçları bekle */
async function searchRoute(page: Page) {
  await pickPlace(page, 'Başlangıç noktası', 'kad', 'Kadıköy')
  await pickPlace(page, 'Nereye gidiyorsun?', 'beşiktaş', 'Beşiktaş')
  await page.getByTestId('planner-panel').getByRole('button', { name: /Rotaları Bul/ }).click()
  await expect(page.getByTestId('planner-panel').getByText(/rota bulundu/)).toBeVisible({ timeout: 15_000 })
}

test('1) ana sayfa yüklenir, başlık ve hero görünür', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/YolZeka/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('belirle')
  await expect(page.getByText('Akıllı Çıkış Zamanı Önerisi')).toBeVisible()
  // navbar linkleri
  for (const label of ['Planlayıcı', 'Nasıl Çalışır', 'SSS', 'Hakkında']) {
    await expect(page.getByRole('link', { name: label }).first()).toBeVisible()
  }
})

test('2) /planla: iki lokasyon ile rota kartları ve kalkış önerisi görünür', async ({ page }) => {
  await page.goto('/planla')
  await searchRoute(page)

  // rota kartları: süre/mesafe + trafik rozeti veya akıcı
  const panel = page.getByTestId('planner-panel')
  await expect(panel.getByText('D-100 üzerinden')).toBeVisible()
  await expect(panel.locator('#route-card-route-0')).toBeVisible()
  await expect(panel.locator('#route-card-route-0')).toHaveAttribute('aria-pressed', 'true')

  // kalkış-zamanı optimizasyon paneli
  await expect(panel.getByText('Şimdi çıkarsan')).toBeVisible({ timeout: 15_000 })
  await expect(panel.getByText('En iyi zaman')).toBeVisible()
  await expect(panel.getByRole('img', { name: /tahmini yolculuk süresi grafiği/i })).toBeVisible()
  await expect(panel.getByText(/Tahmin güveni:/)).toBeVisible()
  // öneri rozeti: pike bağlı olarak "kazan" ya da "stabil/en iyisi" varyantlarından biri
  const badge = panel.getByText(/dk bekleyerek \d+ dk kazan|Şimdi çıkmak en iyisi|trafik stabil/)
  await expect(badge.first()).toBeVisible()

  // zaman slider'ı çalışır
  const slider = panel.getByRole('slider')
  await expect(slider).toBeVisible()
  await slider.fill('30')
  await expect(slider).toHaveAttribute('aria-valuetext', '+30 dk')

  // mock harita rozeti
  await expect(page.getByRole('application', { name: /Rota haritası/ })).toBeVisible()
})

test('3) rota kartı seçimi → adım adım navigasyon güncellenir', async ({ page }) => {
  await page.goto('/planla')
  await searchRoute(page)

  const panel = page.getByTestId('planner-panel')
  // yol tarifi: "Yol tarifi al" butonu ile açılır
  await panel.getByRole('button', { name: /Yol tarifi al/ }).click()
  await expect(panel.getByText('Yol tarifi')).toBeVisible()
  await expect(panel.getByText(/Beşiktaş noktasına var/)).toBeVisible()

  // ikinci karta tıkla → seçim değişir, yol tarifi o rotaya güncellenir
  const second = panel.locator('#route-card-route-1')
  await second.click()
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.locator('#route-card-route-0')).toHaveAttribute('aria-pressed', 'false')
  await expect(panel.getByText('Yol tarifi')).toBeVisible()
})

test('4) /sss: arama sonuçları canlı filtreler', async ({ page }) => {
  await page.goto('/sss')
  const box = page.getByRole('searchbox', { name: 'Soruda ara' })
  await box.fill('kota')
  await expect(page.getByRole('button', { name: /Kota aşımı nasıl önlenir/ })).toBeVisible()
  await expect(page.getByText('2 soru bulundu')).toBeVisible()
  // boş sonuç durumu
  await box.fill('xyzzy-plugh')
  await expect(page.getByText('Sonuç yok — farklı bir kelime dene')).toBeVisible()
})

test('5) sayfalar arası gezinme (navbar)', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation').getByRole('link', { name: 'Nasıl Çalışır' }).click()
  await expect(page).toHaveURL(/nasil-calisir/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('geleceği')
  await page.getByRole('navigation').getByRole('link', { name: 'Hakkında' }).click()
  await expect(page).toHaveURL(/hakkinda/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('kaybedilen')
})
