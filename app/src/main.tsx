import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { installApiUsageFetch } from '@/lib/apiUsage'
import './index.css'
import App from './App.tsx'

installApiUsageFetch()

// Not: StrictMode kullanılmıyor — canvas/GSAP efektlerinin çift çalışmasını önler (react-dev.md)
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
