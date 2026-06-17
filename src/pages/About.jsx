import { PageHeader } from '../components/Layout.jsx'

export default function About() {
  return (
    <>
      <PageHeader title="About" />
      <div className="page" style={{ maxWidth: 760 }}>
        <div className="eyebrow mb-8">Built on open data</div>
        <h2 className="h-display" style={{ fontSize: 34, marginBottom: 14 }}>
          APEX turns the OpenF1 feed into broadcast-grade graphics.
        </h2>
        <p className="muted" style={{ fontSize: 16 }}>
          Every number on this site is fetched live, in your browser, from the free
          OpenF1 API — no backend, no API key. APEX rebuilds the things you watch on a
          race weekend: the timing tower, the position-battle graph, tyre-strategy bars,
          lap-time pace and the trackside weather station.
        </p>

        <h3 className="section-title mt-32">What's inside</h3>
        <div className="grid cols-2">
          <Card title="Timing tower" body="Final classification with gaps, laps and points, straight from session results." />
          <Card title="Position battle" body="The classic order-changes graph — forward-filled and step-plotted from the position feed." />
          <Card title="Tyre strategy" body="A stint Gantt per driver, coloured by compound across the full race distance." />
          <Card title="Pace & speed" body="Lap-time traces, gap-to-pole bars and top-speed leaderboards." />
          <Card title="Championship" body="Drivers' and constructors' tables tallied from every race and sprint result." />
          <Card title="Live weather" body="Air and track temperatures charted across the session." />
        </div>

        <h3 className="section-title mt-32">Data & attribution</h3>
        <p className="muted">
          Data comes from <a className="link-red" href="https://openf1.org" target="_blank" rel="noreferrer">OpenF1</a>,
          which covers seasons from 2023 onward. APEX is an independent project and is not
          associated with, endorsed by, or connected to Formula 1, the FIA, or any team.
          F1, FORMULA 1 and related marks are trademarks of Formula One Licensing BV.
        </p>
        <p className="dim" style={{ fontSize: 13 }}>
          Some endpoints (e.g. session results) are richest for recent seasons; older
          rounds fall back to the position feed where needed.
        </p>
      </div>
    </>
  )
}

function Card({ title, body }) {
  return (
    <div className="panel panel-pad">
      <div className="driver-acr" style={{ fontSize: 15, marginBottom: 6 }}>{title}</div>
      <div className="muted" style={{ fontSize: 14 }}>{body}</div>
    </div>
  )
}
