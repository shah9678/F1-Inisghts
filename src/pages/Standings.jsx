import { useState } from 'react'
import { PageHeader } from '../components/Layout.jsx'
import { ProgressState, ErrorState, EmptyState } from '../components/States.jsx'
import { DriverAvatar, YearSelect, SEASON_YEARS } from '../components/widgets.jsx'
import { useAsyncAction } from '../hooks/useApi.js'
import { getSeason, getMeetingSessions, getRaceSession, getDriverMap, api, mapLimit } from '../api/openf1.js'
import { teamColor } from '../lib/format.js'

const POINTS_SESSIONS = new Set(['Race', 'Sprint'])

export default function Standings() {
  const [year, setYear] = useState(2025)
  const [view, setView] = useState('drivers')
  const { data, loading, error, progress, run } = useAsyncAction()

  const calculate = () => run(async (onProgress) => {
    const meetings = await getSeason(year)
    if (!meetings.length) return { drivers: [], teams: [] }

    // 1. find every points-scoring session (Race + Sprint)
    const sessionLists = await mapLimit(meetings, 5, (m) => getMeetingSessions(m.meeting_key))
    const pointSessions = sessionLists
      .flat()
      .filter((s) => s && POINTS_SESSIONS.has(s.session_name))

    // 2. driver identities from the latest round
    const latestRace = await getRaceSession(meetings[meetings.length - 1].meeting_key)
    const { map: driverMap } = latestRace ? await getDriverMap(latestRace.session_key) : { map: new Map() }

    // 3. pull every result and accumulate points
    const driverAgg = new Map()
    const teamAgg = new Map()
    await mapLimit(pointSessions, 5, async (s) => {
      let results = []
      try { results = await api.sessionResult({ session_key: s.session_key }) } catch { results = [] }
      for (const r of results) {
        const pts = r.points || 0
        const num = r.driver_number
        const d = driverMap.get(num)
        const da = driverAgg.get(num) || { num, driver: d, points: 0, wins: 0, podiums: 0 }
        da.points += pts
        if (r.position === 1 && s.session_name === 'Race') da.wins += 1
        if (r.position <= 3 && s.session_name === 'Race') da.podiums += 1
        if (!da.driver && d) da.driver = d
        driverAgg.set(num, da)

        const team = d?.team_name
        if (team) {
          const ta = teamAgg.get(team) || { team, colour: d.team_colour, points: 0 }
          ta.points += pts
          teamAgg.set(team, ta)
        }
      }
    }, onProgress)

    const drivers = [...driverAgg.values()]
      .filter((x) => x.points > 0 || x.driver)
      .sort((a, b) => b.points - a.points)
    const teams = [...teamAgg.values()].sort((a, b) => b.points - a.points)
    return { drivers, teams, rounds: pointSessions.length }
  })

  return (
    <>
      <PageHeader
        title="Championship"
        right={
          <>
            <YearSelect value={year} onChange={setYear} years={SEASON_YEARS} />
            <button className="btn btn-primary" onClick={calculate} disabled={loading}>
              {loading ? 'Calculating…' : 'Calculate standings'}
            </button>
          </>
        }
      />
      <div className="page">
        {!data && !loading && !error && (
          <EmptyState
            title={`Build the ${year} championship`}
            hint="APEX tallies points from every race and sprint result in the season. Hit “Calculate standings” to crunch the numbers."
          />
        )}
        {loading && <ProgressState label={`Tallying ${year} results…`} progress={progress} />}
        {error && <ErrorState error={error} onRetry={calculate} />}

        {data && !loading && (
          <>
            <div className="tabs mb-24">
              <button className={`tab ${view === 'drivers' ? 'active' : ''}`} onClick={() => setView('drivers')}>Drivers</button>
              <button className={`tab ${view === 'teams' ? 'active' : ''}`} onClick={() => setView('teams')}>Constructors</button>
            </div>
            {view === 'drivers' ? <DriversTable rows={data.drivers} /> : <TeamsTable rows={data.teams} />}
          </>
        )}
      </div>
    </>
  )
}

function DriversTable({ rows }) {
  if (!rows.length) return <EmptyState title="No points recorded" hint="OpenF1 result data is most complete for 2023 onward." />
  const leader = rows[0]?.points || 0
  return (
    <div className="panel panel-pad">
      <table className="tower">
        <thead>
          <tr>
            <th style={{ width: 40 }}>Pos</th>
            <th>Driver</th>
            <th>Team</th>
            <th className="num">Wins</th>
            <th className="num">Podiums</th>
            <th className="num">Points</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.num}>
              <td><span className="pos">{i + 1}</span></td>
              <td>
                <div className="driver-cell">
                  <span className="team-bar" style={{ background: teamColor(r.driver?.team_colour) }} />
                  <DriverAvatar driver={r.driver} size="sm" />
                  <div>
                    <div className="driver-acr">{r.driver?.name_acronym || `#${r.num}`}</div>
                    <div className="driver-name-full muted">{r.driver?.full_name || ''}</div>
                  </div>
                </div>
              </td>
              <td className="muted">{r.driver?.team_name || '—'}</td>
              <td className="num muted">{r.wins}</td>
              <td className="num muted">{r.podiums}</td>
              <td className="num"><span className="pts-pill">{r.points}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TeamsTable({ rows }) {
  if (!rows.length) return <EmptyState title="No constructor points recorded" />
  return (
    <div className="panel panel-pad">
      <table className="tower">
        <thead>
          <tr><th style={{ width: 40 }}>Pos</th><th>Constructor</th><th className="num">Points</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.team}>
              <td><span className="pos">{i + 1}</span></td>
              <td>
                <div className="driver-cell">
                  <span className="team-bar" style={{ background: teamColor(r.colour) }} />
                  <span className="driver-acr">{r.team}</span>
                </div>
              </td>
              <td className="num"><span className="pts-pill">{r.points}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
