import { useState } from 'react'
import { teamColor } from '../lib/format.js'

export function DriverAvatar({ driver, size = 'md' }) {
  const [broken, setBroken] = useState(false)
  const accent = teamColor(driver?.team_colour)
  const cls = size === 'sm' ? 'avatar sm' : 'avatar'

  if (driver?.headshot_url && !broken) {
    return (
      <img
        className={cls}
        src={driver.headshot_url}
        alt={driver.full_name || driver.name_acronym}
        style={{ '--accent': accent }}
        onError={() => setBroken(true)}
        loading="lazy"
      />
    )
  }
  return (
    <span className="avatar-fallback" style={{ '--accent': accent }}>
      {driver?.name_acronym || (driver?.driver_number ?? '?')}
    </span>
  )
}

export function StatCard({ label, value, unit, sub, accent }) {
  return (
    <div className="stat" style={accent ? { '--accent': accent } : undefined}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {value}
        {unit && <small> {unit}</small>}
      </div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

export function YearSelect({ value, onChange, years }) {
  return (
    <div className="field">
      <label>Season</label>
      <select className="select" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {years.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
    </div>
  )
}

export const SEASON_YEARS = [2026, 2025, 2024, 2023]
