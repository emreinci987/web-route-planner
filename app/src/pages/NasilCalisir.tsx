import Hero from '@/components/nasil-calisir/Hero'
import ArchitectureOverview from '@/components/nasil-calisir/ArchitectureOverview'
import WebglLayer from '@/components/nasil-calisir/WebglLayer'
import RoutesApiLayer from '@/components/nasil-calisir/RoutesApiLayer'
import ForecastModel from '@/components/nasil-calisir/ForecastModel'
import DataFlowTimeline from '@/components/nasil-calisir/DataFlowTimeline'
import CtaBand from '@/components/nasil-calisir/CtaBand'

/**
 * /nasil-calisir — Teknoloji hikâyesi: WebGL harita, Routes API, zaman serisi modeli.
 * Tasarım: design/nasil-calisir.md
 */
export default function NasilCalisir() {
  return (
    <>
      <Hero />
      <ArchitectureOverview />
      <WebglLayer />
      <RoutesApiLayer />
      <ForecastModel />
      <DataFlowTimeline />
      <CtaBand />
    </>
  )
}
