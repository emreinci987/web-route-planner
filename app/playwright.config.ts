import { defineConfig, devices } from '@playwright/test'

/**
 * HTG E2E — production build üzerinde `vite preview` ile koşar.
 * Build `--mode test` ile alınır; bu da `.env.test` dosyasını yükler ve
 * gerçek Google API anahtarlarını boş değerlerle override eder. Sonuç:
 * uygulama deterministik mock mode'ta build olur, rota akışı referrer
 * kısıtına takılmadan test edilebilir.
 * Not: preview sunucusu test runner tarafından otomatik başlatılır.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    locale: 'tr-TR',
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /mobile\.spec\.ts/,
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
      testMatch: /mobile\.spec\.ts/,
    },
  ],
  webServer: {
    command: 'npm run build:test && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
