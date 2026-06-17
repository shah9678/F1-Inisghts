import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'

export default function Layout() {
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}

export function PageHeader({ title, crumb, right }) {
  return (
    <header className="topbar">
      <h1>
        {crumb && <span className="crumb">{crumb} / </span>}
        {title}
      </h1>
      {right && <div className="topbar-right">{right}</div>}
    </header>
  )
}
