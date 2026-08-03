import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'

// Not: StrictMode kullanılmıyor — canvas/GSAP efektlerinin çift çalışmasını önler (react-dev.md)
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
