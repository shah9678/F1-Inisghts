import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/Layout.jsx'
import { Loader, ErrorState } from '../components/States.jsx'
import { StatCard, DriverAvatar, YearSelect, SEASON_YEARS } from '../components/widgets.jsx'
import { useApi } from '../hooks/useApi.js'
import { useGoToRace } from '../hooks/useGoToRace.js'
import {
  getSeason, getRaceSession, getDriverMap, api,
} from '../api/openf1.js'
import {
  flagFromCountryCode, formatDateRange, formatDate,
} from '../lib/format.js'

const DEFAULT_YEAR = 2025

export default function Dashboard() {
  const [year, setYear] = useState(DEFAULT_YEAR)

  const { data, loading, error } = useApi(async () => {
    const season = await getSeason(year)
    if (!season.length) return { season, latest: null }
    const latest = season[season.length - 1]
    const race = await getRaceSession(latest.meeting_key)
    let podium = []
    let driverMap = new Map()
    if (race) {
      const { map } = await getDriverMap(race.session_key)
      driverMap = map
      try {
        const results = await api.sessionResult({ session_key: race.session_key })
        podium = results
          .filter((r) => r.position != null)
          .sort((a, b) => a.position - b.position)
          .slice(0, 3)
          .map((r) => ({ ...r, driver: map.get(r.driver_number) }))
      } catch { /* session_result may not exist for older sessions */ }
    }
    return { season, latest, race, podium, driverMap }
  }, [year])

  const recent = useMemo(() => {
    if (!data?.season) return []
    return [...data.season].slice(-4).reverse()
  }, [data])

  return (
    <>
      <PageHeader
        title="Dashboard"
        right={
          <>
            <span className="live-dot">OpenF1 feed</span>
            <YearSelect value={year} onChange={setYear} years={SEASON_YEARS} />
          </>
        }
      />
      <div className="page">
        {loading && <Loader label="Loading the season…" />}
        {error && <ErrorState error={error} />}
        {data && !loading && (
          <>
            {data.latest ? (
              <Hero meeting={data.latest} race={data.race} podium={data.podium} />
            ) : (
              <div className="panel panel-pad">No meetings found for {year} yet.</div>
            )}

            <div className="grid cols-4 mt-24">
              <StatCard label="Season" value={year} sub="Championship year" />
              <StatCard label="Rounds" value={data.season.length} sub="Grands Prix" accent="var(--cyan)" />
              <StatCard
                label="Latest round"
                value={data.season.length}
                sub={data.latest?.meeting_name || '—'}
                accent="var(--green)"
              />
              <StatCard
                label="Drivers"
                value={data.driverMap?.size || '—'}
                sub="On the grid"
                accent="var(--amber)"
              />
            </div>

            <h2 className="section-title mt-32">Recent rounds</h2>
            <RecentRounds meetings={recent} />
          </>
        )}
      </div>
    </>
  )
}

function Hero({ meeting, race, podium }) {
  return (
    <section className="hero">
      <svg className="speedlines" viewBox="0 0 800 220" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: 7 }).map((_, i) => (
          <line key={i} x1={520 + i * 12} y1={-20} x2={420 + i * 12} y2={240}
            stroke="rgba(225,6,0,0.18)" strokeWidth="1.5" />
        ))}
      </svg>
      <div className="row" style={{ alignItems: 'flex-start', gap: 18 }}>
        <span className="hero-flag">{flagFromCountryCode(meeting.country_code)}</span>
        <div className="grow">
          <div className="eyebrow">Latest round · {meeting.country_name}</div>
          <div className="hero-title">{meeting.meeting_name}</div>
          <div className="hero-meta">
            {meeting.circuit_short_name} · {formatDateRange(meeting.date_start)}
          </div>
          {podium?.length > 0 && (
            <div className="row mt-24 wrap" style={{ gap: 18 }}>
              {podium.map((p, i) => (
                <div key={p.driver_number} className="row" style={{ gap: 9 }}>
                  <span className="pos" style={{ color: ['#ffd166', '#cfd2d6', '#cd7f32'][i] }}>
                    P{p.position}
                  </span>
                  <DriverAvatar driver={p.driver} size="sm" />
                  <span className="driver-acr">{p.driver?.name_acronym || p.driver_number}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        {race && (
          <Link to={`/session/${race.session_key}`} className="btn btn-primary nowrap">
            Open the race →
          </Link>
        )}
      </div>
    </section>
  )
}

function RecentRounds({ meetings }) {
  const { go, pending } = useGoToRace()
  return (
    <div className="grid cols-2">
      {meetings.map((m) => (
        <button
          key={m.meeting_key}
          className="race-card"
          style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }}
          onClick={() => go(m.meeting_key)}
          disabled={pending === m.meeting_key}
        >
          <span className="flag">{flagFromCountryCode(m.country_code)}</span>
          <div className="grow">
            <div className="gp-name">{m.meeting_name}</div>
            <div className="gp-meta">{m.circuit_short_name} · {formatDate(m.date_start)}</div>
          </div>
          <span className="link-red nowrap">
            {pending === m.meeting_key ? 'Opening…' : 'View →'}
          </span>
        </button>
      ))}
    </div>
  )
}
