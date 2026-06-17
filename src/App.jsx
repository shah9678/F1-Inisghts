import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Calendar from './pages/Calendar.jsx'
import RaceDetail from './pages/RaceDetail.jsx'
import Drivers from './pages/Drivers.jsx'
import Standings from './pages/Standings.jsx'
import Telemetry from './pages/Telemetry.jsx'
import About from './pages/About.jsx'
import NotFound from './pages/NotFound.jsx'
import Insights from './pages/Insights.jsx'   // with the other page imports

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="standings" element={<Standings />} />
        <Route path="drivers" element={<Drivers />} />
        <Route path="telemetry" element={<Telemetry />} />
        <Route path="session/:sessionKey" element={<RaceDetail />} />
        <Route path="about" element={<About />} />
        <Route path="*" element={<NotFound />} />
        <Route path="insights" element={<Insights />} />   {/* inside <Route element={<Layout />}> */}
      </Route>
    </Routes>
  )
}
