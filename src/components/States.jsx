export function Loader({ label = 'Pulling live data from OpenF1…' }) {
  return (
    <div className="center-state">
      <div className="spinner" />
      <div className="state-title">{label}</div>
    </div>
  )
}

export function ProgressState({ label, progress = 0 }) {
  return (
    <div className="center-state">
      <div className="state-title">{label}</div>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <div className="mono dim" style={{ fontSize: 12 }}>{Math.round(progress * 100)}%</div>
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  const message =
    error?.message || 'Something went wrong talking to the timing feed.'
  return (
    <div className="center-state">
      <div className="state-title" style={{ color: 'var(--red)' }}>Telemetry lost</div>
      <p className="muted" style={{ maxWidth: 460 }}>{message}</p>
      {onRetry && (
        <button className="btn btn-primary" onClick={onRetry}>Retry</button>
      )}
    </div>
  )
}

export function EmptyState({ title = 'No data for this session', hint }) {
  return (
    <div className="center-state">
      <div className="state-title">{title}</div>
      {hint && <p className="muted" style={{ maxWidth: 440 }}>{hint}</p>}
    </div>
  )
}
