import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import Lenis from 'lenis'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

/**
 * Nested-route pattern (react-dev.md): Layout <Outlet/> render eder,
 * App.tsx nested <Route> kullanır.
 *
 * Navbar positioning contract: Navbar `fixed top-0 h-16` olduğu için içerik
 * offset'i burada yaşar (`pt-16`). Sayfalar nav yüksekliğini telafi ETMEZ;
 * full-bleed hero'lar kendi içinde `-mt-16` ile opt-out eder.
 */
export default function Layout() {
  const { pathname } = useLocation()

  // Route değişiminde başa dön
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  // Lenis smooth scroll — landing sayfalarında aktif, planner (/planla) app-shell'inde kapalı
  useEffect(() => {
    if (pathname.startsWith('/planla')) return
    const lenis = new Lenis({ lerp: 0.12 })
    let rafId = 0
    const loop = (time: number) => {
      lenis.raf(time)
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [pathname])

  return (
    <div className="min-h-[100dvh] bg-ink-950 text-paper">
      <Navbar />
      <main key={pathname} className="animate-page-fade pt-16">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
