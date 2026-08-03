import Hero from '@/components/home/Hero'
import ProblemMarquee from '@/components/home/ProblemMarquee'
import Features from '@/components/home/Features'
import HowItWorks from '@/components/home/HowItWorks'
import Stats from '@/components/home/Stats'
import Testimonials from '@/components/home/Testimonials'
import FinalCta from '@/components/home/FinalCta'

export default function Home() {
  return (
    <>
      <Hero />
      <ProblemMarquee />
      <Features />
      <HowItWorks />
      <Stats />
      <Testimonials />
      <FinalCta />
    </>
  )
}
