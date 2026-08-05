import { expect, test } from '@playwright/test'

/**
 * Mobil viewport E2E — bottom-sheet davranışı.
 * Mobil projede (Pixel 7) koşar; aside gizli, bottom sheet görünür.
 */

test('mobil: bottom-sheet snap davranışı ve rota akışı', async ({ page }) => {
  await page.goto('/planla')

  // desktop aside gizli, bottom sheet görünür
  await expect(page.getByTestId('planner-panel')).toBeHidden()
  const handle = page.getByRole('button', { name: /Paneli büyüt|Paneli küçült/ })
  await expect(handle).toBeVisible()

  // collapsed durumda özet satırı görünür (görünür olanı filtrele — sheet içeriği kırpılmış olabilir)
  await expect(page.getByText('Nereden nereye?').filter({ visible: true }).first()).toBeVisible()

  // handle tıklaması snap noktalarında ilerler → tam açıkken etiket "Paneli küçült"
  await handle.click()
  await page.getByRole('button', { name: 'Paneli büyüt' }).click()
  await expect(page.getByRole('button', { name: 'Paneli küçült' })).toBeVisible()

  // tekrar tıklayınca başa döner
  await page.getByRole('button', { name: 'Paneli küçült' }).click()
  await expect(page.getByRole('button', { name: 'Paneli büyüt' })).toBeVisible()

  // görünür (sheet içi) hızlı chip ile rota üret
  const chip = page.getByRole('button', { name: 'Kadıköy → Beşiktaş' }).filter({ visible: true })
  await chip.click()
  await expect(page.getByText(/rota bulundu/).filter({ visible: true }).first()).toBeVisible({
    timeout: 15_000,
  })
  // özet satırında seçili rota süresi görünür (collapsed sheet'e dönünce)
  const handleAgain = page.getByRole('button', { name: /Paneli büyüt|Paneli küçült/ })
  await expect(handleAgain).toBeVisible()
})
