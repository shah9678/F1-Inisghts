import { useState, useEffect, useRef } from 'react'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell,
} from 'recharts'
import { PageHeader } from '../components/Layout.jsx'
import { ProgressState, ErrorState, EmptyState } from '../components/States.jsx'
import { DriverAvatar, YearSelect, SEASON_YEARS } from '../components/widgets.jsx'
import { useAsyncAction } from '../hooks/useApi.js'
import { buildSeasonBrief, briefingText } from '../lib/seasonBrief.js'
import { teamColor, flagFromCountryCode, formatDateRange } from '../lib/format.js'
import {
  getOllamaConfig, setOllamaConfig, checkOllama, streamGenerate,
} from '../lib/ollama.js'

const acr = (d) => d.driver?.name_acronym || `#${d.num}`

export default function Insights() {
  const [year, setYear] = useState(2025)
  const brief = useAsyncAction()

  useEffect(() => {
    brief.run((onProgress) => buildSeasonBrief(year, onProgress))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year])

  const b = brief.data

  return (
    <>
      <PageHeader
        title="Insights"
        right={<YearSelect value={year} onChange={setYear} years={SEASON_YEARS} />}
      />
      <div className="page">
        {brief.loading && <ProgressState label={`Assembling the ${year} season…`} progress={brief.progress} />}
        {brief.error && <ErrorState error={brief.error} onRetry={() => brief.run((p) => buildSeasonBrief(year, p))} />}
        {b && b.empty && (
          <EmptyState title={`No ${year} data`} hint="OpenF1 covers 2023 onward — try another season." />
        )}

        {b && !b.empty && !brief.loading && (
          <>
            <SeasonHead b={b} />
            <AIPanel b={b} />
            <Charts b={b} />
          </>
        )}
      </div>
    </>
  )
}

/* ---------- season header strip ------------------------------------------ */
function SeasonHead({ b }) {
  const leader = b.standings[0]
  return (
    <>
      <section className="hero" style={{ padding: '24px 28px' }}>
        <div className="row between wrap" style={{ gap: 18 }}>
          <div>
            <div className="eyebrow">{b.seasonComplete ? 'Season complete' : 'Next round'}</div>
            <div className="hero-title" style={{ fontSize: 'clamp(22px,3vw,32px)' }}>
              {b.nextRace
                ? <>{flagFromCountryCode(b.nextRace.country_code)} {b.nextRace.meeting_name}</>
                : 'Championship decided on points'}
            </div>
            <div className="hero-meta">
              {b.nextRace
                ? `${b.nextRace.circuit_short_name} · ${formatDateRange(b.nextRace.date_start)}`
                : `${b.completedRounds.length} of ${b.totalRounds} rounds run`}
            </div>
          </div>
          {leader && (
            <div className="row" style={{ gap: 12 }}>
              <DriverAvatar driver={leader.driver} />
              <div>
                <div className="eyebrow" style={{ color: 'var(--slate-dim)' }}>Championship leader</div>
                <div className="driver-acr" style={{ fontSize: 18 }}>{leader.driver?.full_name || acr(leader)}</div>
                <div className="mono" style={{ color: teamColor(leader.driver?.team_colour) }}>{leader.points} pts</div>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="grid cols-4 mt-24">
        <Stat label="Rounds run" value={`${b.completedRounds.length}/${b.totalRounds}`} accent="var(--cyan)" />
        <Stat label="Races left" value={b.upcoming.length} accent="var(--amber)" />
        <Stat label="Leader gap" value={b.standings[1] ? `${b.standings[0].points - b.standings[1].points}` : '—'} unit="pts" accent="var(--green)" />
        <Stat label="Different winners" value={new Set(b.standings.filter((d) => d.wins > 0).map((d) => d.num)).size} accent="var(--red)" />
      </div>
    </>
  )
}

/* ---------- local Mistral panel ------------------------------------------ */
function AIPanel({ b }) {
  const [cfg, setCfg] = useState(getOllamaConfig())
  const [status, setStatus] = useState(null)     // {ok, msg, models}
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState('')
  const [err, setErr] = useState(null)
  const [showSettings, setShowSettings] = useState(false)
  const abortRef = useRef(null)
  const outRef = useRef(null)

  useEffect(() => () => abortRef.current?.abort(), [])
  useEffect(() => { if (outRef.current) outRef.current.scrollTop = outRef.current.scrollHeight }, [out])

  const saveCfg = (patch) => {
    const next = { ...cfg, ...patch }
    setCfg(next); setOllamaConfig(patch)
  }

  const test = async () => {
    setStatus({ ok: null, msg: 'Checking…' })
    try {
      const models = await checkOllama(cfg.base)
      const has = models.some((m) => m.startsWith(cfg.model))
      setStatus({
        ok: has,
        models,
        msg: has
          ? `Connected · ${models.length} model(s) installed`
          : `Connected, but "${cfg.model}" isn't installed. Run: ollama pull ${cfg.model}`,
      })
    } catch (e) {
      setStatus({ ok: false, msg: e.message })
    }
  }

  const generate = async () => {
    setErr(null); setOut(''); setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller

    const system =
      'You are a sharp, concise Formula 1 data analyst. Reason only from the data you are given; ' +
      'never invent statistics. Use markdown with short headings and bullet points. Be specific and confident ' +
      'but flag genuine uncertainty.'

    const ask = b.seasonComplete
      ? 'The season is over. Write: (1) a short title-race summary, (2) 2–3 defining storylines, ' +
        '(3) who has momentum into next season and why. Keep it tight.'
      : 'Write: (1) a 2–3 sentence state-of-the-season summary, (2) 2–3 key storylines, ' +
        '(3) a prediction for the NEXT RACE — a predicted podium (P1, P2, P3) each with one line of reasoning, ' +
        'plus a one-line confidence note. Ground every claim in the data above.'

    const prompt = `${briefingText(b)}\n\n---\nTASK:\n${ask}`

    try {
      for await (const chunk of streamGenerate({
        base: cfg.base, model: cfg.model, system, prompt, signal: controller.signal,
      })) {
        setOut((o) => o + chunk)
      }
    } catch (e) {
      if (e.name !== 'AbortError') setErr(e.message)
    } finally {
      setBusy(false); abortRef.current = null
    }
  }

  const stop = () => abortRef.current?.abort()

  return (
    <div className="panel panel-pad mt-24" style={{ borderColor: 'rgba(225,6,0,0.35)' }}>
      <div className="row between wrap mb-16" style={{ gap: 12 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          Mistral analyst <span className="dim mono" style={{ fontSize: 11, letterSpacing: '0.12em' }}>· local · {cfg.model}</span>
        </h2>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-ghost" onClick={() => setShowSettings((s) => !s)}>Settings</button>
          <button className="btn" onClick={test}>Test connection</button>
          {busy
            ? <button className="btn" onClick={stop}>Stop</button>
            : <button className="btn btn-primary" onClick={generate}>Generate insights</button>}
        </div>
      </div>

      {showSettings && (
        <div className="row wrap mb-16" style={{ gap: 12 }}>
          <div className="field grow">
            <label>Ollama base URL</label>
            <input className="input" value={cfg.base} onChange={(e) => saveCfg({ base: e.target.value })}
              placeholder="/ollama  or  http://localhost:11434" />
          </div>
          <div className="field">
            <label>Model</label>
            <input className="input" value={cfg.model} onChange={(e) => saveCfg({ model: e.target.value })} />
          </div>
        </div>
      )}

      {status && (
        <div className="mono mb-16" style={{ fontSize: 12.5, color: status.ok === false ? 'var(--red)' : status.ok ? 'var(--green)' : 'var(--slate)' }}>
          {status.msg}
        </div>
      )}

      {!out && !busy && !err && (
        <p className="muted" style={{ maxWidth: 640 }}>
          This sends a compact summary of the {b.year} season to your local Mistral model and streams back
          analysis and a race prediction. Nothing leaves your Mac. Hit <b>Generate insights</b>.
        </p>
      )}

      {err && (
        <div className="panel panel-pad" style={{ background: 'rgba(225,6,0,0.06)', borderColor: 'rgba(225,6,0,0.4)' }}>
          <div className="driver-acr" style={{ color: 'var(--red)', marginBottom: 6 }}>Couldn't reach Mistral</div>
          <div className="muted" style={{ fontSize: 13.5 }}>{err}</div>
          <div className="dim" style={{ fontSize: 12.5, marginTop: 8 }}>
            Make sure Ollama is running, <code>mistral</code> is pulled, and either the Vite proxy is set
            (base <code>/ollama</code>) or <code>OLLAMA_ORIGINS</code> allows the browser.
          </div>
        </div>
      )}

      {(out || busy) && (
        <div ref={outRef} className="md-output" style={{
          maxHeight: 460, overflowY: 'auto', background: 'var(--carbon)',
          border: '1px solid var(--line)', borderRadius: 10, padding: '14px 18px',
        }}>
          <Markdown text={out} />
          {busy && <span style={{ display: 'inline-block', width: 8, height: 15, background: 'var(--red)', marginLeft: 2, verticalAlign: 'text-bottom' }} />}
        </div>
      )}
    </div>
  )
}

/* ---------- charts -------------------------------------------------------- */
function Charts({ b }) {
  const top10 = b.standings.slice(0, 10)
  const champBar = top10.map((d) => ({ name: acr(d), points: d.points, colour: teamColor(d.driver?.team_colour) }))
  const progKeys = b.standings.slice(0, 6).map((d) => ({ key: acr(d), colour: teamColor(d.driver?.team_colour) }))
  const winsBar = b.standings.slice(0, 8).map((d) => ({ name: acr(d), Wins: d.wins, Podiums: d.podiums }))

  // radar: top 3 normalized
  const top3 = b.standings.slice(0, 3)
  const maxP = Math.max(1, ...top3.map((d) => d.points))
  const maxW = Math.max(1, ...top3.map((d) => d.wins))
  const maxPo = Math.max(1, ...top3.map((d) => d.podiums))
  const rel = (d) => (d.finishes + d.dnf ? (d.finishes / (d.finishes + d.dnf)) * 100 : 0)
  const radarData = ['Points', 'Wins', 'Podiums', 'Reliability'].map((metric) => {
    const row = { metric }
    for (const d of top3) {
      row[acr(d)] = metric === 'Points' ? Math.round((d.points / maxP) * 100)
        : metric === 'Wins' ? Math.round((d.wins / maxW) * 100)
        : metric === 'Podiums' ? Math.round((d.podiums / maxPo) * 100)
        : Math.round(rel(d))
    }
    return row
  })

  return (
    <>
      <h2 className="section-title mt-32">Championship</h2>
      <div className="grid cols-2">
        <Card title="Drivers' points">
          <div style={{ height: 360 }}>
            <ResponsiveContainer>
              <BarChart layout="vertical" data={champBar} margin={{ top: 4, right: 18, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="var(--line-soft)" horizontal={false} />
                <XAxis type="number" stroke="var(--line)" tickLine={false} />
                <YAxis type="category" dataKey="name" width={48} stroke="var(--line)" tickLine={false} />
                <Tooltip contentStyle={tip} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Bar dataKey="points" radius={[0, 4, 4, 0]}>
                  {champBar.map((d, i) => <Cell key={i} fill={d.colour} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Constructors' share">
          <div style={{ height: 360 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={b.teams} dataKey="points" nameKey="team" cx="50%" cy="50%"
                  innerRadius={60} outerRadius={120} paddingAngle={2}>
                  {b.teams.map((t, i) => <Cell key={i} fill={teamColor(t.colour)} stroke="var(--carbon)" strokeWidth={2} />)}
                </Pie>
                <Tooltip contentStyle={tip} formatter={(v, n) => [`${v} pts`, n]} />
                <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'var(--mono)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <h2 className="section-title mt-32">Trends</h2>
      <Card title="Points progression (top 6)">
        <div style={{ height: 380 }}>
          <ResponsiveContainer>
            <LineChart data={b.progression} margin={{ top: 6, right: 18, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="var(--line-soft)" vertical={false} />
              <XAxis dataKey="round" stroke="var(--line)" tickLine={false} tickFormatter={(v) => `R${v}`} />
              <YAxis width={40} stroke="var(--line)" tickLine={false} />
              <Tooltip contentStyle={tip} labelFormatter={(v) => `Round ${v}`} />
              <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'var(--mono)' }} />
              {progKeys.map(({ key, colour }) => (
                <Line key={key} type="monotone" dataKey={key} stroke={colour} strokeWidth={2}
                  dot={false} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid cols-2 mt-16">
        <Card title="Wins & podiums">
          <div style={{ height: 320 }}>
            <ResponsiveContainer>
              <BarChart data={winsBar} margin={{ top: 6, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="var(--line-soft)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--line)" tickLine={false} />
                <YAxis width={28} stroke="var(--line)" tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tip} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'var(--mono)' }} />
                <Bar dataKey="Podiums" fill="#5b5b6b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Wins" fill="var(--red)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Top-3 contenders, compared">
          <div style={{ height: 320 }}>
            <ResponsiveContainer>
              <RadarChart data={radarData} outerRadius={110}>
                <PolarGrid stroke="var(--line)" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: 'var(--slate)', fontSize: 12, fontFamily: 'var(--mono)' }} />
                {top3.map((d, i) => (
                  <Radar key={d.num} name={acr(d)} dataKey={acr(d)}
                    stroke={teamColor(d.driver?.team_colour)}
                    fill={teamColor(d.driver?.team_colour)} fillOpacity={0.18} strokeWidth={2} />
                ))}
                <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'var(--mono)' }} />
                <Tooltip contentStyle={tip} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <h2 className="section-title mt-32">Recent form</h2>
      <FormHeatmap b={b} />
    </>
  )
}

function FormHeatmap({ b }) {
  if (!b.form.length || !b.formRoundMeta.length) {
    return <div className="panel panel-pad muted">Not enough completed rounds yet.</div>
  }
  return (
    <div className="panel panel-pad" style={{ overflowX: 'auto' }}>
      <table className="tower" style={{ minWidth: 460 }}>
        <thead>
          <tr>
            <th>Driver</th>
            {b.formRoundMeta.map((m) => (
              <th key={m.round} className="num" title={m.name}>
                {flagFromCountryCode(m.code)} R{m.round}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.form.map((row) => (
            <tr key={row.num}>
              <td>
                <div className="driver-cell">
                  <span className="team-bar" style={{ background: teamColor(row.driver?.team_colour) }} />
                  <span className="driver-acr">{row.driver?.name_acronym || `#${row.num}`}</span>
                </div>
              </td>
              {row.cells.map((c, i) => (
                <td key={i} className="num">
                  <span style={{
                    display: 'inline-block', minWidth: 30, padding: '4px 6px', borderRadius: 6,
                    fontFamily: 'var(--mono)', fontWeight: 700, fontSize: 12.5,
                    ...cellStyle(c),
                  }}>
                    {c.empty ? '–' : c.dnf ? 'DNF' : c.pos}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function cellStyle(c) {
  if (c.empty) return { color: 'var(--slate-dim)', background: 'transparent' }
  if (c.dnf) return { color: '#ffb4b1', background: 'rgba(225,6,0,0.18)' }
  const p = c.pos
  if (p === 1) return { color: '#1a1500', background: 'var(--amber)' }
  if (p <= 3) return { color: '#0b0b10', background: '#cfd2d6' }
  if (p <= 10) return { color: '#d7ffe9', background: 'rgba(45,212,167,0.22)' }
  return { color: 'var(--slate)', background: 'var(--asphalt-2)' }
}

/* ---------- tiny helpers -------------------------------------------------- */
const tip = { background: 'var(--asphalt-2)', border: '1px solid var(--line)' }

function Stat({ label, value, unit, accent }) {
  return (
    <div className="stat" style={{ '--accent': accent }}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}{unit && <small> {unit}</small>}</div>
    </div>
  )
}

function Card({ title, children }) {
  return (
    <div className="panel panel-pad">
      <h3 className="section-title" style={{ fontSize: 13 }}>{title}</h3>
      {children}
    </div>
  )
}

/* Minimal, safe markdown renderer for the model's streamed output. */
function Markdown({ text }) {
  const lines = text.split('\n')
  const blocks = []
  let list = null
  const flush = () => { if (list) { blocks.push({ type: 'ul', items: list }); list = null } }

  lines.forEach((raw, i) => {
    const line = raw.replace(/\s+$/, '')
    if (/^#{1,6}\s/.test(line)) { flush(); blocks.push({ type: 'h', level: (line.match(/^#+/)[0].length), text: line.replace(/^#+\s/, '') }) }
    else if (/^\s*[-*]\s+/.test(line)) { (list ||= []).push(line.replace(/^\s*[-*]\s+/, '')) }
    else if (/^\s*\d+\.\s+/.test(line)) { (list ||= []).push(line.replace(/^\s*\d+\.\s+/, '')) }
    else if (line.trim() === '') { flush(); blocks.push({ type: 'gap', key: `g${i}` }) }
    else { flush(); blocks.push({ type: 'p', text: line }) }
  })
  flush()

  return (
    <div style={{ lineHeight: 1.6 }}>
      {blocks.map((bl, i) => {
        if (bl.type === 'h') return <div key={i} className="driver-acr" style={{ fontSize: bl.level <= 2 ? 16 : 14, margin: '12px 0 4px' }}>{inline(bl.text)}</div>
        if (bl.type === 'ul') return <ul key={i} style={{ margin: '4px 0 8px', paddingLeft: 20 }}>{bl.items.map((t, j) => <li key={j} style={{ marginBottom: 3 }}>{inline(t)}</li>)}</ul>
        if (bl.type === 'p') return <p key={i} style={{ margin: '6px 0' }}>{inline(bl.text)}</p>
        return <div key={i} style={{ height: 4 }} />
      })}
    </div>
  )
}

function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : <span key={i}>{part}</span>
  )
}