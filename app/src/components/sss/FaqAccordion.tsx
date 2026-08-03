import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { SearchX } from 'lucide-react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { FAQ_GROUPS, filterFaq } from './faq-data'
import type { FaqGroup } from './faq-data'
import { cn } from '@/lib/utils'

const norm = (s: string) => s.toLocaleLowerCase('tr')

/** Eşleşen kelimeyi cyan mark ile vurgular */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = norm(query.trim())
  if (!q) return <>{text}</>
  const lower = norm(text)
  const parts: ReactNode[] = []
  let i = 0
  let k = 0
  for (;;) {
    const idx = lower.indexOf(q, i)
    if (idx === -1) {
      parts.push(text.slice(i))
      break
    }
    if (idx > i) parts.push(text.slice(i, idx))
    parts.push(
      <mark key={k++} className="rounded bg-cyan/20 px-0.5 text-cyan">
        {text.slice(idx, idx + q.length)}
      </mark>,
    )
    i = idx + q.length
  }
  return <>{parts}</>
}

function FaqList({
  items,
  query,
  prefix,
}: {
  items: { q: string; a: string }[]
  query: string
  prefix: string
}) {
  return (
    <Accordion type="single" collapsible className="space-y-3">
      {items.map((item, i) => (
        <AccordionItem
          key={`${prefix}-${i}`}
          value={`${prefix}-${i}`}
          className="rounded-2xl border border-ink-700 bg-ink-900 px-5 transition-colors data-[state=open]:border-cyan/40"
        >
          <AccordionTrigger className="py-4 text-left font-display text-base font-medium text-paper hover:text-cyan hover:no-underline [&[data-state=open]>svg]:text-cyan">
            <Highlight text={item.q} query={query} />
          </AccordionTrigger>
          <AccordionContent className="text-sm leading-relaxed text-mist">
            <Highlight text={item.a} query={query} />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}

/**
 * Section 3 — SSS Accordion: Ürün/Teknik tab'lı, aramayla canlı filtrelenir.
 * Bu ağaçta sadece Framer Motion kullanılır (GSAP izolasyon kuralı).
 */
export default function FaqAccordion({ query }: { query: string }) {
  const [tab, setTab] = useState<FaqGroup['id']>('urun')
  const searching = query.trim().length > 0
  const results = useMemo(() => (searching ? filterFaq(query) : []), [query, searching])

  return (
    <section className="mx-auto max-w-3xl px-6 py-16 md:py-24">
      <h2 className="text-center font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-[44px]">
        Sıkça sorulan <span className="text-gradient">sorular</span>
      </h2>

      {/* tab toggle — arama aktifken gizlenir */}
      {!searching && (
        <div
          role="tablist"
          aria-label="Soru grupları"
          className="mx-auto mt-8 flex w-fit rounded-full border border-ink-700 bg-ink-900 p-1"
        >
          {FAQ_GROUPS.map((g) => (
            <button
              key={g.id}
              role="tab"
              aria-selected={tab === g.id}
              onClick={() => setTab(g.id)}
              className={cn(
                'relative rounded-full px-6 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan',
                tab === g.id ? 'text-ink-950' : 'text-mist hover:text-paper',
              )}
            >
              {tab === g.id && (
                <motion.span
                  layoutId="faq-tab-pill"
                  className="bg-cta absolute inset-0 rounded-full"
                  transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
                />
              )}
              <span className="relative z-10">{g.label}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mt-8">
        {searching ? (
          results.length > 0 ? (
            <FaqList items={results.map((r) => r.item)} query={query} prefix="arama" />
          ) : (
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center gap-3 py-14 text-center text-mist"
            >
              <SearchX className="h-8 w-8 text-faint" aria-hidden="true" />
              Sonuç yok — farklı bir kelime dene
            </motion.p>
          )
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <FaqList
                items={FAQ_GROUPS.find((g) => g.id === tab)!.items}
                query=""
                prefix={tab}
              />
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </section>
  )
}
