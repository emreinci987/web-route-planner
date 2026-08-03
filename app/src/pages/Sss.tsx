import { useEffect, useMemo, useState } from 'react'
import Hero from '@/components/sss/Hero'
import ApiGuide from '@/components/sss/ApiGuide'
import FaqAccordion from '@/components/sss/FaqAccordion'
import CtaSection from '@/components/sss/CtaSection'
import { filterFaq } from '@/components/sss/faq-data'

/**
 * /sss — SSS accordion + "Hangi Google API'leri gerekli?" rehberi.
 * Arama 200ms debounce ile accordion listesini canlı filtreler.
 * Tasarım: design/sss.md
 */
export default function Sss() {
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query), 200)
    return () => window.clearTimeout(t)
  }, [query])

  const searching = debounced.trim().length > 0
  const resultCount = useMemo(() => (searching ? filterFaq(debounced).length : 0), [debounced, searching])

  return (
    <>
      <Hero query={query} onQueryChange={setQuery} resultCount={resultCount} searching={searching} />
      <ApiGuide />
      <FaqAccordion query={debounced} />
      <CtaSection />
    </>
  )
}
