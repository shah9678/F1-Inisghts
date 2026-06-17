import { useState } from 'react'
import { PageHeader } from '../components/Layout.jsx'
import { Loader, ErrorState, EmptyState } from '../components/States.jsx'
import { YearSelect, SEASON_YEARS } from '../components/widgets.jsx'
import { useApi } from '../hooks/useApi.js'
import { useGoToRace } from '../hooks/useGoToRace.js'
import { getSeason } from '../api/openf1.js'
import { flagFromCountryCode, formatDate } from '../lib/format.js'

export default function Calendar() {
  const [year, setYear] = useState(2025)
  const { data, loading, error } = useApi(() => getSeason(year), [year])
  const { go, pending } = useGoToRace()

  return (
    <>
      <PageHeader
        title="Calendar"
        right={<YearSelect value={year} onChange={setYear} years={SEASON_YEARS} />}
      />
      <div className="page">
        {loading && <Loader label={`Loading the ${year} calendar…`} />}
        {error && <ErrorState error={error} />}
        {data && !loading && (
          data.length === 0
            ? <EmptyState title={`No ${year} calendar yet`} hint="Try a previous season — OpenF1 covers 2023 onward." />
            : (
              <>
                <p className="muted mb-24">
                  {data.length} rounds · select a Grand Prix to open its race, timing tower and strategy.
                </p>
                <div className="grid cols-2">
                  {data.map((m, i) => (
                    <button
                      key={m.meeting_key}
                      className="race-card"
                      style={{ textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }}
                      onClick={() => go(m.meeting_key)}
                      disabled={pending === m.meeting_key}
                    >
                      <span className="round-badge">R{i + 1}</span>
                      <span className="flag">{flagFromCountryCode(m.country_code)}</span>
                      <div className="grow">
                        <div className="gp-name">{m.meeting_name}</div>
                        <div className="gp-meta">
                          {m.circuit_short_name} · {m.country_name} · {formatDate(m.date_start)}
                        </div>
                      </div>
                      <span className="link-red nowrap">
                        {pending === m.meeting_key ? 'Opening…' : 'Open →'}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )
        )}
      </div>
    </>
  )
}
