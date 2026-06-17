import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Legend,
} from 'recharts'
import { PageHeader } from '../components/Layout.jsx'
import { Loader, ErrorState, EmptyState } from '../components/States.jsx'
import { DriverAvatar } from '../components/widgets.jsx'
import { useApi } from '../hooks/useApi.js'
import { api, getDriverMap } from '../api/openf1.js'
import { buildPositionSeries } from '../lib/positions.js'
import {
  teamColor, formatLapTime, formatGap, compoundClass, compoundShort,
  flagFromCountryCode, formatDateRange,
} from '../lib/format.js'

const TABS = ['Timing', 'Battle', 'Strategy', 'Pace', 'Weather']

export default function RaceDetail() {
  const { sessionKey } = useParams()
  const key = Number(sessionKey)
  const [tab, setTab] = useState('Timing')

  const head = useApi(async () => {
    const [sessions, { map }] = await Promise.all([
      api.sessions({ session_key: key }),
      getDriverMap(key),
    ])
    return { session: sessions[0] || null, driverMap: map }
  }, [key])

  if (head.loading) return <Loader label="Loading session…" />
  if (head.error) return <ErrorState error={head.error} />
  const { session, driverMap } = head.data
  if (!session) return <EmptyState title="Session not found" />

  return (
    <>
      <PageHeader
        title={`${session.country_name} · ${session.session_name}`}
        crumb={session.year}
        right={
          <Link to={`/telemetry`} state={{ sessionKey: key }} className="btn btn-ghost nowrap">
            Compare pace →
          </Link>
        }
      />
      <div className="page">
        <SessionBanner session={session} driverCount={driverMap.size} />

        <div className="tabs mt-24">
          {TABS.map((t) => (
            <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>

        {tab === 'Timing' && <TimingTower sessionKey={key} driverMap={driverMap} />}
        {tab === 'Battle' && <BattleChart sessionKey={key} driverMap={driverMap} session={session} />}
        {tab === 'Strategy' && <Strategy sessionKey={key} driverMap={driverMap} />}
        {tab === 'Pace' && <Pace sessionKey={key} driverMap={driverMap} />}
        {tab === 'Weather' && <Weather sessionKey={key} />}
      </div>
    </>
  )
}

function SessionBanner({ session, driverCount }) {
  return (
    <section className="hero" style={{ padding: '26px 30px' }}>
      <div className="row" style={{ gap: 18 }}>
        <span className="hero-flag" style={{ fontSize: 34 }}>
          {flagFromCountryCode(session.country_code)}
        </span>
        <div className="grow">
          <div className="eyebrow">{session.location} · {session.session_type}</div>
          <div className="hero-title" style={{ fontSize: 'clamp(24px,3vw,34px)' }}>
            {session.circuit_short_name}
          </div>
          <div className="hero-meta">{formatDateRange(session.date_start)} · {driverCount} cars</div>
        </div>
      </div>
    </section>
  )
}

/* ---------- Timing tower -------------------------------------------------- */
function useResults(sessionKey, driverMap) {
  return useApi(async () => {
    try {
      const results = await api.sessionResult({ session_key: sessionKey })
      if (results?.length) {
        return results
          .filter((r) => r.position != null)
          .sort((a, b) => a.position - b.position)
          .map((r) => ({
            position: r.position,
            driver: driverMap.get(r.driver_number),
            driver_number: r.driver_number,
            points: r.points,
            laps: r.number_of_laps,
            gap: r.gap_to_leader,
            dnf: r.dnf, dns: r.dns, dsq: r.dsq,
          }))
      }
    } catch { /* fall through */ }
    // Fallback: derive final order from the position feed
    const pos = await api.position({ session_key: sessionKey })
    const last = new Map()
    for (const p of pos) {
      const prev = last.get(p.driver_number)
      if (!prev || new Date(p.date) > new Date(prev.date)) last.set(p.driver_number, p)
    }
    return [...last.values()]
      .filter((p) => p.position != null)
      .sort((a, b) => a.position - b.position)
      .map((p) => ({
        position: p.position,
        driver: driverMap.get(p.driver_number),
        driver_number: p.driver_number,
      }))
  }, [sessionKey])
}

function TimingTower({ sessionKey, driverMap }) {
  const { data, loading, error } = useResults(sessionKey, driverMap)
  if (loading) return <Loader label="Building the timing tower…" />
  if (error) return <ErrorState error={error} />
  if (!data?.length) return <EmptyState title="No classification for this session" />

  const hasPoints = data.some((r) => r.points != null)
  return (
    <div className="panel panel-pad">
      <table className="tower">
        <thead>
          <tr>
            <th style={{ width: 40 }}>Pos</th>
            <th>Driver</th>
            <th>Team</th>
            <th className="num">Laps</th>
            <th className="num">Gap</th>
            {hasPoints && <th className="num">Pts</th>}
          </tr>
        </thead>
        <tbody>
          {data.map((r) => {
            const c = teamColor(r.driver?.team_colour)
            const status = r.dnf ? 'DNF' : r.dsq ? 'DSQ' : r.dns ? 'DNS' : null
            return (
              <tr key={r.driver_number}>
                <td><span className="pos">{r.position}</span></td>
                <td>
                  <div className="driver-cell">
                    <span className="team-bar" style={{ background: c }} />
                    <DriverAvatar driver={r.driver} size="sm" />
                    <div>
                      <div className="driver-acr">{r.driver?.name_acronym || `#${r.driver_number}`}</div>
                      <div className="driver-name-full muted">{r.driver?.full_name || ''}</div>
                    </div>
                  </div>
                </td>
                <td className="muted">{r.driver?.team_name || '—'}</td>
                <td className="num muted">{r.laps ?? '—'}</td>
                <td className="num">
                  {status
                    ? <span style={{ color: 'var(--red)' }}>{status}</span>
                    : <span className={`gap ${r.position === 1 ? 'lead' : ''}`}>
                        {r.position === 1 ? 'LEADER' : formatGap(r.gap)}
                      </span>}
                </td>
                {hasPoints && <td className="num">{r.points != null ? <span className="pts-pill">{r.points}</span> : '—'}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/* ---------- Position battle chart (signature) ----------------------------- */
function BattleChart({ sessionKey, driverMap }) {
  const { data, loading, error } = useApi(async () => {
    const rows = await api.position({ session_key: sessionKey })
    return buildPositionSeries(rows, driverMap)
  }, [sessionKey])
  const [hidden, setHidden] = useState(() => new Set())

  if (loading) return <Loader label="Charting every position change…" />
  if (error) return <ErrorState error={error} />
  if (!data?.data?.length) return <EmptyState title="No position data" hint="Position tracking is available for race sessions." />

  const toggle = (k) => setHidden((h) => {
    const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k); return n
  })
  const yMax = data.drivers.length

  return (
    <div className="panel panel-pad">
      <div className="row between mb-16 wrap">
        <h2 className="section-title" style={{ margin: 0 }}>Position changes</h2>
        <span className="mono dim" style={{ fontSize: 12 }}>P1 at top · tap a driver to isolate</span>
      </div>
      <div className="chart-wrap" style={{ height: 460 }}>
        <ResponsiveContainer>
          <LineChart data={data.data} margin={{ top: 6, right: 16, left: -8, bottom: 4 }}>
            <CartesianGrid stroke="var(--line-soft)" vertical={false} />
            <XAxis dataKey="t" tickFormatter={(v) => `${Math.round(v)}'`}
              stroke="var(--line)" tickLine={false} />
            <YAxis reversed domain={[1, yMax]} ticks={range(1, yMax)}
              width={28} stroke="var(--line)" tickLine={false} />
            <Tooltip
              contentStyle={{ background: 'var(--asphalt-2)', border: '1px solid var(--line)' }}
              labelFormatter={(v) => `${Math.round(v)} min`}
              formatter={(val, name) => [`P${val}`, name]}
            />
            {data.drivers.map(({ key, driver }) => (
              <Line
                key={key}
                type="stepAfter"
                dataKey={key}
                stroke={teamColor(driver?.team_colour)}
                strokeWidth={hidden.has(key) ? 0 : 2}
                dot={false}
                isAnimationActive={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="legend mt-16">
        {data.drivers.map(({ key, driver }) => (
          <span
            key={key}
            className="chip"
            data-on={!hidden.has(key)}
            style={!hidden.has(key) ? { background: teamColor(driver?.team_colour) } : {}}
            onClick={() => toggle(key)}
          >
            {key}
          </span>
        ))}
      </div>
    </div>
  )
}

/* ---------- Strategy: stints + pit ---------------------------------------- */
function Strategy({ sessionKey, driverMap }) {
  const { data, loading, error } = useApi(async () => {
    const [stints, pits] = await Promise.all([
      api.stints({ session_key: sessionKey }),
      api.pit({ session_key: sessionKey }),
    ])
    const maxLap = Math.max(1, ...stints.map((s) => s.lap_end || 0))
    const byDriver = new Map()
    for (const s of stints) {
      if (!byDriver.has(s.driver_number)) byDriver.set(s.driver_number, [])
      byDriver.get(s.driver_number).push(s)
    }
    const rows = [...byDriver.entries()].map(([num, segs]) => ({
      num,
      driver: driverMap.get(num),
      segs: segs.sort((a, b) => (a.lap_start || 0) - (b.lap_start || 0)),
    })).sort((a, b) => (a.driver?.name_acronym || '').localeCompare(b.driver?.name_acronym || ''))
    return { rows, maxLap, pits }
  }, [sessionKey])

  if (loading) return <Loader label="Reconstructing tyre strategies…" />
  if (error) return <ErrorState error={error} />
  if (!data?.rows?.length) return <EmptyState title="No stint data" hint="Tyre strategy is recorded for race sessions." />

  const { rows, maxLap } = data
  return (
    <div className="panel panel-pad">
      <h2 className="section-title">Tyre strategy</h2>
      <div>
        {rows.map(({ num, driver, segs }) => (
          <div key={num} className="stint-row">
            <div className="row" style={{ gap: 8 }}>
              <span className="team-bar" style={{ background: teamColor(driver?.team_colour) }} />
              <span className="driver-acr">{driver?.name_acronym || `#${num}`}</span>
            </div>
            <div className="stint-track">
              {segs.map((s, i) => {
                const start = s.lap_start || 1
                const end = s.lap_end || maxLap
                const left = ((start - 1) / maxLap) * 100
                const width = ((end - start + 1) / maxLap) * 100
                const cls = compoundClass(s.compound)
                return (
                  <span
                    key={i}
                    className={`stint-seg tyre-${cls}`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                    title={`${s.compound || 'Unknown'} · laps ${start}–${end}`}
                  >
                    {width > 6 ? compoundShort(s.compound) : ''}
                  </span>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="legend mt-24">
        {[['SOFT', 'Soft'], ['MEDIUM', 'Medium'], ['HARD', 'Hard'], ['INTERMEDIATE', 'Inter'], ['WET', 'Wet']].map(([k, label]) => (
          <span className="legend-item" key={k}>
            <span className={`legend-swatch tyre-${k}`} /> {label}
          </span>
        ))}
      </div>
    </div>
  )
}

/* ---------- Pace: lap times ----------------------------------------------- */
function Pace({ sessionKey, driverMap }) {
  const { data, loading, error } = useApi(async () => {
    const laps = await api.laps({ session_key: sessionKey })
    const byDriver = new Map()
    for (const l of laps) {
      if (l.lap_duration == null) continue
      if (!byDriver.has(l.driver_number)) byDriver.set(l.driver_number, [])
      byDriver.get(l.driver_number).push(l)
    }
    // pick the 5 drivers with the most laps for a readable default
    const ranked = [...byDriver.entries()].sort((a, b) => b[1].length - a[1].length)
    const maxLap = Math.max(1, ...laps.map((l) => l.lap_number || 0))
    const merged = []
    for (let lap = 1; lap <= maxLap; lap++) {
      const row = { lap }
      for (const [num, ls] of byDriver) {
        const d = driverMap.get(num)
        const k = d?.name_acronym || `#${num}`
        const match = ls.find((x) => x.lap_number === lap)
        // ignore obvious in/out laps & SC laps by clipping extreme values later
        if (match?.lap_duration) row[k] = +match.lap_duration.toFixed(3)
      }
      merged.push(row)
    }
    const drivers = ranked.map(([num]) => {
      const d = driverMap.get(num)
      return { key: d?.name_acronym || `#${num}`, driver: d }
    })
    return { merged, drivers }
  }, [sessionKey])

  const [selected, setSelected] = useState(null) // null => default first 5

  if (loading) return <Loader label="Loading lap times…" />
  if (error) return <ErrorState error={error} />
  if (!data?.merged?.length) return <EmptyState title="No lap data" />

  const active = selected || new Set(data.drivers.slice(0, 5).map((d) => d.key))
  const toggle = (k) => {
    const base = selected ? new Set(selected) : new Set(data.drivers.slice(0, 5).map((d) => d.key))
    base.has(k) ? base.delete(k) : base.add(k)
    setSelected(base)
  }

  return (
    <div className="panel panel-pad">
      <div className="row between mb-16 wrap">
        <h2 className="section-title" style={{ margin: 0 }}>Lap-time pace</h2>
        <span className="mono dim" style={{ fontSize: 12 }}>lower is faster · pick drivers below</span>
      </div>
      <div className="chart-wrap" style={{ height: 420 }}>
        <ResponsiveContainer>
          <LineChart data={data.merged} margin={{ top: 6, right: 16, left: 6, bottom: 4 }}>
            <CartesianGrid stroke="var(--line-soft)" vertical={false} />
            <XAxis dataKey="lap" stroke="var(--line)" tickLine={false} />
            <YAxis
              domain={['dataMin - 1', 'dataMax + 1']}
              tickFormatter={formatLapTime}
              width={62}
              stroke="var(--line)"
              tickLine={false}
            />
            <Tooltip
              contentStyle={{ background: 'var(--asphalt-2)', border: '1px solid var(--line)' }}
              labelFormatter={(v) => `Lap ${v}`}
              formatter={(val, name) => [formatLapTime(val), name]}
            />
            {data.drivers.filter((d) => active.has(d.key)).map(({ key, driver }) => (
              <Line key={key} type="monotone" dataKey={key}
                stroke={teamColor(driver?.team_colour)} strokeWidth={2}
                dot={false} isAnimationActive={false} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="legend mt-16">
        {data.drivers.map(({ key, driver }) => (
          <span key={key} className="chip" data-on={active.has(key)}
            style={active.has(key) ? { background: teamColor(driver?.team_colour) } : {}}
            onClick={() => toggle(key)}>
            {key}
          </span>
        ))}
      </div>
    </div>
  )
}

/* ---------- Weather ------------------------------------------------------- */
function Weather({ sessionKey }) {
  const { data, loading, error } = useApi(async () => {
    const w = await api.weather({ session_key: sessionKey })
    return w.map((row, i) => ({
      i,
      air: row.air_temperature,
      track: row.track_temperature,
      humidity: row.humidity,
      wind: row.wind_speed,
      rain: row.rainfall,
    }))
  }, [sessionKey])

  if (loading) return <Loader label="Reading the weather station…" />
  if (error) return <ErrorState error={error} />
  if (!data?.length) return <EmptyState title="No weather data" />

  const latest = data[data.length - 1]
  return (
    <>
      <div className="grid cols-4 mb-24">
        <Stat label="Air temp" value={fmt(latest.air)} unit="°C" accent="var(--amber)" />
        <Stat label="Track temp" value={fmt(latest.track)} unit="°C" accent="var(--red)" />
        <Stat label="Humidity" value={fmt(latest.humidity)} unit="%" accent="var(--cyan)" />
        <Stat label="Wind" value={fmt(latest.wind)} unit="m/s" accent="var(--green)" />
      </div>
      <div className="panel panel-pad">
        <h2 className="section-title">Temperatures across the session</h2>
        <div className="chart-wrap" style={{ height: 340 }}>
          <ResponsiveContainer>
            <AreaChart data={data} margin={{ top: 6, right: 16, left: -8, bottom: 4 }}>
              <defs>
                <linearGradient id="gTrack" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--red)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--red)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gAir" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--amber)" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="var(--amber)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--line-soft)" vertical={false} />
              <XAxis dataKey="i" stroke="var(--line)" tickLine={false} tick={false} />
              <YAxis width={36} stroke="var(--line)" tickLine={false} unit="°" />
              <Tooltip contentStyle={{ background: 'var(--asphalt-2)', border: '1px solid var(--line)' }} />
              <Legend />
              <Area type="monotone" dataKey="track" name="Track" stroke="var(--red)" fill="url(#gTrack)" strokeWidth={2} isAnimationActive={false} />
              <Area type="monotone" dataKey="air" name="Air" stroke="var(--amber)" fill="url(#gAir)" strokeWidth={2} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  )
}

function Stat({ label, value, unit, accent }) {
  return (
    <div className="stat" style={{ '--accent': accent }}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}<small> {unit}</small></div>
    </div>
  )
}

/* ---------- utils --------------------------------------------------------- */
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
const fmt = (v) => (v == null ? '—' : Number(v).toFixed(1))
