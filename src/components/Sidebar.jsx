import { NavLink } from 'react-router-dom'
import {
  IconGauge, IconCalendar, IconTrophy, IconHelmet, IconBolt, IconInfo,
} from './icons.jsx'
import { IconSpark } from './icons.jsx'   // add to the existing icon import

const links = [
  { to: '/', label: 'Dashboard', icon: IconGauge, end: true },
  { to: '/calendar', label: 'Calendar', icon: IconCalendar },
  { to: '/standings', label: 'Standings', icon: IconTrophy },
  { to: '/drivers', label: 'Grid', icon: IconHelmet },
  { to: '/telemetry', label: 'Pace lab', icon: IconBolt },
  { to: '/about', label: 'About', icon: IconInfo },
  { to: '/insights', label: 'Insights', icon: IconSpark },
]

export default function Sidebar() {
  return (
    <aside className="rail">
      <div className="brand">
        <span className="brand-mark">
          <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M7 22 L13 10 H17 L11 22 Z M15 22 L21 10 H25 L19 22 Z" fill="#fff" />
          </svg>
        </span>
        <div>
          <div className="brand-name">APEX</div>
          <div className="brand-sub">F1 Telemetry</div>
        </div>
      </div>

      <div className="nav-group-label">Explore</div>
      <nav>
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="nav-link">
            <Icon /> <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="rail-foot">
        Data: <a href="https://openf1.org" target="_blank" rel="noreferrer">OpenF1</a><br />
        Unofficial. Not affiliated with Formula 1.
      </div>
    </aside>
  )
}
