import { Link } from 'react-router-dom'
import { PageHeader } from '../components/Layout.jsx'

export default function NotFound() {
  return (
    <>
      <PageHeader title="Off track" />
      <div className="center-state" style={{ minHeight: '60vh' }}>
        <div className="h-display" style={{ fontSize: 72, color: 'var(--red)' }}>DNF</div>
        <p className="muted">That page isn't on the grid.</p>
        <Link to="/" className="btn btn-primary">Back to the dashboard</Link>
      </div>
    </>
  )
}
