import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV_HEIGHT = 'h-16'
export { NAV_HEIGHT }

const LINKS = [
  { to: '/planla', label: 'Planlayıcı' },
  { to: '/nasil-calisir', label: 'Nasıl Çalışır' },
  { to: '/sss', label: 'SSS' },
  { to: '/hakkinda', label: 'Hakkında' },
]

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="YolZeka ana sayfa">
      <img src="/logo.svg" alt="" width={32} height={32} className="rounded-lg" />
      <span className="font-display text-xl font-bold tracking-tight text-paper">
        Yol<span className="text-cyan">Zeka</span>
      </span>
    </Link>
  )
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    const rafId = requestAnimationFrame(onScroll)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  // route değişince drawer'ı kapat (render sırasında state düzeltme deseni)
  const [prevPath, setPrevPath] = useState(location.pathname)
  if (prevPath !== location.pathname) {
    setPrevPath(location.pathname)
    setOpen(false)
  }

  return (
    <header
      className={cn(
        'fixed top-0 inset-x-0 z-50 border-b transition-colors duration-300 backdrop-blur-xl',
        scrolled ? 'bg-ink-950/90 border-ink-700/80' : 'bg-ink-950/70 border-ink-700/60',
      )}
    >
      <nav className={cn('mx-auto flex max-w-7xl items-center justify-between px-6', NAV_HEIGHT)}>
        <Logo />

        {/* desktop linkler */}
        <ul className="hidden items-center gap-8 md:flex">
          {LINKS.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                className={({ isActive }) =>
                  cn(
                    'group relative text-sm font-medium transition-colors',
                    isActive ? 'text-cyan' : 'text-mist hover:text-paper',
                  )
                }
              >
                {l.label}
                <span className="absolute -bottom-1.5 left-0 h-px w-0 bg-cyan transition-all duration-200 group-hover:w-full" />
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          <Link
            to="/planla"
            className="bg-cta bg-cta-hover hidden items-center gap-1.5 rounded-full px-5 py-2 text-sm font-semibold text-ink-950 transition active:scale-[0.97] md:inline-flex"
          >
            Rota Planla
            <ArrowRight className="h-4 w-4" />
          </Link>

          {/* mobil hamburger */}
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink-700 bg-ink-800 text-paper md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* mobil drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="drawer"
            className="fixed inset-0 top-16 z-40 bg-ink-950/98 backdrop-blur-xl md:hidden"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <ul className="flex flex-col gap-2 px-6 py-8">
              {LINKS.map((l, i) => (
                <motion.li
                  key={l.to}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.06 * i, duration: 0.3 }}
                >
                  <NavLink
                    to={l.to}
                    className={({ isActive }) =>
                      cn(
                        'block rounded-xl px-4 py-3 font-display text-2xl font-semibold',
                        isActive ? 'text-cyan' : 'text-paper hover:bg-ink-800',
                      )
                    }
                  >
                    {l.label}
                  </NavLink>
                </motion.li>
              ))}
              <motion.li
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.06 * LINKS.length, duration: 0.3 }}
                className="pt-4"
              >
                <Link
                  to="/planla"
                  className="bg-cta inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold text-ink-950"
                >
                  Rota Planla
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
