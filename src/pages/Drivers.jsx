import { useState, useEffect } from 'react'
import { PageHeader } from '../components/Layout.jsx'
import { Loader, ErrorState, EmptyState } from '../components/States.jsx'
import { DriverAvatar, YearSelect, SEASON_YEARS } from '../components/widgets.jsx'
import { useApi } from '../hooks/useApi.js'
import { getSeason, getRaceSession, api } from '../api/openf1.js'
import { teamColor } from '../lib/format.js'

export default function Drivers() {
  const [year, setYear] = useState(2025)
  const [meetingKey, setMeetingKey] = useState(null)

  const season = useApi(() => getSeason(year), [year])

  // default to the latest round when the season loads / year changes
  useEffect(() => {
    if (season.data?.length) setMeetingKey(season.data[season.data.length - 1].meeting_key)
  }, [season.data])

  const grid = useApi(async () => {
    if (!meetingKey) return null
    const race = await getRaceSession(meetingKey)
    if (!race) return { drivers: [] }
    const drivers = await api.drivers({ session_key: race.session_key })
    // group by team for a tidy gallery
    const byTeam = new Map()
    for (const d of drivers) {
      const t = d.team_name || 'Unknown'
      if (!byTeam.has(t)) byTeam.set(t, [])
      byTeam.get(t).push(d)
    }
    return { drivers, byTeam: [...byTeam.entries()] }
  }, [meetingKey])

  return (
    <>
      <PageHeader
        title="The grid"
        right={
          <>
            {season.data?.length > 0 && (
              <div className="field">
                <label>Round</label>
                <select
                  className="select"
                  value={meetingKey ?? ''}
                  onChange={(e) => setMeetingKey(Number(e.target.value))}
                >
                  {season.data.map((m, i) => (
                    <option key={m.meeting_key} value={m.meeting_key}>
                      R{i + 1} · {m.meeting_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <YearSelect value={year} onChange={setYear} years={SEASON_YEARS} />
          </>
        }
      />
      <div className="page">
        {(season.loading || grid.loading) && <Loader label="Loading drivers…" />}
        {(season.error || grid.error) && <ErrorState error={season.error || grid.error} />}
        {grid.data && !grid.loading && (
          grid.data.drivers.length === 0
            ? <EmptyState title="No driver line-up for this round" />
            : grid.data.byTeam.map(([team, drivers]) => (
              <div key={team} className="mb-24">
                <h2 className="section-title" style={{ color: teamColor(drivers[0]?.team_colour) }}>
                  {team}
                </h2>
                <div className="grid cols-4">
                  {drivers.map((d) => <DriverCard key={d.driver_number} d={d} />)}
                </div>
              </div>
            ))
        )}
      </div>
    </>
  )
}

function DriverCard({ d }) {
  const accent = teamColor(d.team_colour)
  return (
    <div className="driver-card" style={{ '--accent': accent }}>
      <span className="accent-strip" />
      <span className="num-ghost">{d.driver_number}</span>
      <div className="row" style={{ gap: 13 }}>
        <DriverAvatar driver={d} />
        <div>
          <div className="driver-acr" style={{ fontSize: 17 }}>{d.name_acronym}</div>
          <div className="muted" style={{ fontSize: 13 }}>{d.full_name}</div>
        </div>
      </div>
      <div className="row between mt-16">
        <span className="mono dim" style={{ fontSize: 12 }}>#{d.driver_number}</span>
        <span className="mono" style={{ fontSize: 12, color: accent }}>{d.country_code || ''}</span>
      </div>
    </div>
  )
}
