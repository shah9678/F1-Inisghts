import { useState, useEffect } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import { PageHeader } from '../components/Layout.jsx'
import { Loader, ErrorState, EmptyState } from '../components/States.jsx'
import { DriverAvatar, YearSelect, SEASON_YEARS } from '../components/widgets.jsx'
import { useApi } from '../hooks/useApi.js'
import { getSeason, getMeetingSessions, getDriverMap, api } from '../api/openf1.js'
import { teamColor, formatLapTime } from '../lib/format.js'

export default function Telemetry() {
  const [year, setYear] = useState(2025)
  const [meetingKey, setMeetingKey] = useState(null)
  const [sessionKey, setSessionKey] = useState(null)

  const season = useApi(() => getSeason(year), [year])
  useEffect(() => {
    if (season.data?.length) setMeetingKey(season.data[season.data.length - 1].meeting_key)
  }, [season.data])

  const sessions = useApi(async () => {
    if (!meetingKey) return null
    return getMeetingSessions(meetingKey)
  }, [meetingKey])

  useEffect(() => {
    if (sessions.data?.length) {
      const preferred =
        sessions.data.find((s) => s.session_name === 'Qualifying') ||
        sessions.data.find((s) => s.session_type === 'Race') ||
        sessions.data[sessions.data.length - 1]
      setSessionKey(preferred?.session_key ?? null)
    }
  }, [sessions.data])

  const analysis = useApi(async () => {
    if (!sessionKey) return null
    const [{ map }, laps] = await Promise.all([
      getDriverMap(sessionKey),
      api.laps({ session_key: sessionKey }),
    ])
    const agg = new Map()
    for (const l of laps) {
      const a = agg.get(l.driver_number) || { num: l.driver_number, fastest: null, topSpeed: null }
      if (l.lap_duration != null && (a.fastest == null || l.lap_duration < a.fastest)) a.fastest = l.lap_duration
      if (l.st_speed != null && (a.topSpeed == null || l.st_speed > a.topSpeed)) a.topSpeed = l.st_speed
      agg.set(l.driver_number, a)
    }
    const rows = [...agg.values()].map((a) => ({ ...a, driver: map.get(a.num) }))
    const byLap = rows.filter((r) => r.fastest != null).sort((a, b) => a.fastest - b.fastest)
    const bySpeed = rows.filter((r) => r.topSpeed != null).sort((a, b) => b.topSpeed - a.topSpeed)
    const best = byLap[0]?.fastest
    const chart = byLap.slice(0, 12).map((r) => ({
      name: r.driver?.name_acronym || `#${r.num}`,
      delta: best ? +(r.fastest - best).toFixed(3) : 0,
      colour: teamColor(r.driver?.team_colour),
    }))
    return { byLap, bySpeed, best, chart }
  }, [sessionKey])

  return (
    <>
      <PageHeader
        title="Pace lab"
        right={
          <>
            {sessions.data?.length > 0 && (
              <div className="field">
                <label>Session</label>
                <select className="select" value={sessionKey ?? ''} onChange={(e) => setSessionKey(Number(e.target.value))}>
                  {sessions.data.map((s) => (
                    <option key={s.session_key} value={s.session_key}>{s.session_name}</option>
                  ))}
                </select>
              </div>
            )}
            {season.data?.length > 0 && (
              <div className="field">
                <label>Round</label>
                <select className="select" value={meetingKey ?? ''} onChange={(e) => setMeetingKey(Number(e.target.value))}>
                  {season.data.map((m, i) => (
                    <option key={m.meeting_key} value={m.meeting_key}>R{i + 1} · {m.meeting_name}</option>
                  ))}
                </select>
              </div>
            )}
            <YearSelect value={year} onChange={setYear} years={SEASON_YEARS} />
          </>
        }
      />
      <div className="page">
        {(season.loading || sessions.loading || analysis.loading) && <Loader label="Crunching lap data…" />}
        {(season.error || sessions.error || analysis.error) && (
          <ErrorState error={season.error || sessions.error || analysis.error} />
        )}
        {analysis.data && !analysis.loading && (
          analysis.data.byLap.length === 0
            ? <EmptyState title="No lap data for this session" hint="Try Qualifying or the Race — practice sessions sometimes lack timing." />
            : (
              <>
                <div className="panel panel-pad mb-24">
                  <div className="row between mb-16 wrap">
                    <h2 className="section-title" style={{ margin: 0 }}>Gap to fastest lap</h2>
                    <span className="mono dim" style={{ fontSize: 12 }}>
                      Pole pace: {formatLapTime(analysis.data.best)}
                    </span>
                  </div>
                  <div className="chart-wrap" style={{ height: 360 }}>
                    <ResponsiveContainer>
                      <BarChart data={analysis.data.chart} margin={{ top: 6, right: 16, left: 0, bottom: 4 }}>
                        <CartesianGrid stroke="var(--line-soft)" vertical={false} />
                        <XAxis dataKey="name" stroke="var(--line)" tickLine={false} interval={0} angle={-35} textAnchor="end" height={56} />
                        <YAxis width={44} stroke="var(--line)" tickLine={false} tickFormatter={(v) => `+${v}s`} />
                        <Tooltip
                          contentStyle={{ background: 'var(--asphalt-2)', border: '1px solid var(--line)' }}
                          formatter={(v) => [`+${v}s`, 'Gap']}
                        />
                        <Bar dataKey="delta" radius={[4, 4, 0, 0]}>
                          {analysis.data.chart.map((d, i) => <Cell key={i} fill={d.colour} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="grid cols-2">
                  <LeaderBoard
                    title="Fastest lap"
                    rows={analysis.data.byLap.slice(0, 10)}
                    value={(r) => formatLapTime(r.fastest)}
                  />
                  <LeaderBoard
                    title="Top speed"
                    rows={analysis.data.bySpeed.slice(0, 10)}
                    value={(r) => `${r.topSpeed} km/h`}
                  />
                </div>
              </>
            )
        )}
      </div>
    </>
  )
}

function LeaderBoard({ title, rows, value }) {
  return (
    <div className="panel panel-pad">
      <h2 className="section-title">{title}</h2>
      <table className="tower">
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.num}>
              <td><span className="pos">{i + 1}</span></td>
              <td>
                <div className="driver-cell">
                  <span className="team-bar" style={{ background: teamColor(r.driver?.team_colour) }} />
                  <DriverAvatar driver={r.driver} size="sm" />
                  <span className="driver-acr">{r.driver?.name_acronym || `#${r.num}`}</span>
                </div>
              </td>
              <td className="num">{value(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
