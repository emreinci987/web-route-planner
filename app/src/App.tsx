import { Routes, Route } from 'react-router'
import Layout from '@/components/Layout'
import Home from '@/pages/Home'
import Planla from '@/pages/Planner'
import NasilCalisir from '@/pages/NasilCalisir'
import Sss from '@/pages/Sss'
import Hakkinda from '@/pages/Hakkinda'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="planla" element={<Planla />} />
        <Route path="nasil-calisir" element={<NasilCalisir />} />
        <Route path="sss" element={<Sss />} />
        <Route path="hakkinda" element={<Hakkinda />} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  )
}
