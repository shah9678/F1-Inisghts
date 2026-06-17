/* ============================================================
   Season briefing
   Fetches a full season once and derives everything the Insights
   page needs: standings, points progression, recent form, the
   next race, and a compact text brief for the LLM.
   ============================================================ */
   import {
    getSeason, getMeetingSessions, getDriverMap, api, mapLimit,
  } from '../api/openf1.js'
  
  const POINT_SESSIONS = new Set(['Race', 'Sprint'])
  
  export async function buildSeasonBrief(year, onProgress) {
    const meetings = await getSeason(year)
    if (!meetings.length) return { year, empty: true }
  
    // 1. sessions per meeting -> identify Race / Sprint
    const sessionLists = await mapLimit(meetings, 3, (m) => getMeetingSessions(m.meeting_key))
    const rounds = meetings.map((m, i) => {
      const sessions = Array.isArray(sessionLists[i]) ? sessionLists[i] : []
      const race = sessions.find((s) => s.session_name === 'Race') ||
        sessions.find((s) => s.session_type === 'Race')
      const sprint = sessions.find((s) => s.session_name === 'Sprint')
      return { round: i + 1, meeting: m, race, sprint }
    })
  
    // 2. driver identities from the most recent round that has a race
    const lastWithRace = [...rounds].reverse().find((r) => r.race)
    const { map: driverMap } = lastWithRace
      ? await getDriverMap(lastWithRace.race.session_key)
      : { map: new Map() }
  
    // 3. every points-scoring result
    const jobs = []
    for (const r of rounds) {
      if (r.race) jobs.push({ round: r.round, type: 'Race', key: r.race.session_key })
      if (r.sprint) jobs.push({ round: r.round, type: 'Sprint', key: r.sprint.session_key })
    }
    const results = await mapLimit(jobs, 3, async (job) => {
      try {
        const res = await api.sessionResult({ session_key: job.key })
        return { ...job, res: res || [] }
      } catch {
        return { ...job, res: [] }
      }
    }, onProgress)
  
    // 4. aggregate per driver
    const dmap = new Map()
    for (const r of results) {
      if (!r || !Array.isArray(r.res)) continue
      for (const e of r.res) {
        const num = e.driver_number
        const d = dmap.get(num) || {
          num, driver: driverMap.get(num),
          points: 0, wins: 0, podiums: 0, dnf: 0, finishes: 0,
          byRound: new Map(), racePos: new Map(),
        }
        const pts = e.points || 0
        d.points += pts
        d.byRound.set(r.round, (d.byRound.get(r.round) || 0) + pts)
        if (r.type === 'Race') {
          if (e.position === 1) d.wins += 1
          if (e.position != null && e.position <= 3) d.podiums += 1
          if (e.dnf) d.dnf += 1
          if (e.position != null && !e.dnf) { d.finishes += 1; d.racePos.set(r.round, e.position) }
        }
        if (!d.driver) d.driver = driverMap.get(num)
        dmap.set(num, d)
      }
    }
  
    const standings = [...dmap.values()].sort((a, b) => b.points - a.points)
  
    // constructors
    const tmap = new Map()
    for (const d of standings) {
      const team = d.driver?.team_name
      if (!team) continue
      const t = tmap.get(team) || { team, colour: d.driver?.team_colour, points: 0 }
      t.points += d.points
      tmap.set(team, t)
    }
    const teams = [...tmap.values()].sort((a, b) => b.points - a.points)
  
    // completed race rounds, in order
    const completedRounds = [...new Set(
      results.filter((r) => r && r.type === 'Race' && Array.isArray(r.res) && r.res.length).map((r) => r.round)
    )].sort((a, b) => a - b)
  
    // cumulative points progression for the top 6
    const topProg = standings.slice(0, 6)
    const run = new Map(topProg.map((d) => [d.num, 0]))
    const progression = completedRounds.map((round) => {
      const row = { round }
      for (const d of topProg) {
        run.set(d.num, run.get(d.num) + (d.byRound.get(round) || 0))
        row[acr(d)] = run.get(d.num)
      }
      return row
    })
  
    // recent form: last up to 5 completed rounds, top 10 drivers
    const formRounds = completedRounds.slice(-5)
    const formRoundMeta = formRounds.map((rn) => {
      const meeting = rounds.find((r) => r.round === rn)?.meeting
      return { round: rn, code: meeting?.country_code, name: meeting?.meeting_name }
    })
    const form = standings.slice(0, 10).map((d) => ({
      num: d.num, driver: d.driver,
      cells: formRounds.map((rn) => {
        if (d.byRound.get(rn) == null && !d.racePos.has(rn)) {
          // appeared in results but no race position -> DNF if recorded, else blank
        }
        const pos = d.racePos.get(rn)
        const scored = d.byRound.get(rn)
        if (pos != null) return { pos }
        if (scored != null) return { pos: null, dnf: true }
        return { empty: true }
      }),
    }))
  
    // upcoming
    const now = Date.now()
    const upcoming = meetings.filter((m) => new Date(m.date_start).getTime() > now)
    const nextRace = upcoming[0] || null
    const seasonComplete = upcoming.length === 0
  
    return {
      year, empty: false,
      rounds, standings, teams, progression,
      form, formRoundMeta,
      completedRounds, totalRounds: rounds.length,
      nextRace, upcoming, seasonComplete, driverMap,
    }
  }
  
  function acr(d) { return d.driver?.name_acronym || `#${d.num}` }
  
  /* Compact, token-friendly text brief for the model. */
  export function briefingText(b) {
    if (b.empty) return 'No data available for this season.'
    const L = []
    L.push(`FORMULA 1 ${b.year} — after ${b.completedRounds.length} of ${b.totalRounds} rounds.`)
    L.push('')
    L.push("DRIVERS' CHAMPIONSHIP (top 10):")
    b.standings.slice(0, 10).forEach((d, i) => {
      L.push(`${i + 1}. ${acr(d)} ${d.driver?.full_name || ''} (${d.driver?.team_name || '—'}) — ${d.points} pts, ${d.wins} wins, ${d.podiums} podiums, ${d.dnf} DNF`)
    })
    L.push('')
    L.push('CONSTRUCTORS (top 5):')
    b.teams.slice(0, 5).forEach((t, i) => L.push(`${i + 1}. ${t.team} — ${t.points} pts`))
    L.push('')
    L.push('RECENT FORM (finishing positions, oldest→newest; X = DNF/—):')
    const labels = b.formRoundMeta.map((m) => m.code || `R${m.round}`).join(' ')
    L.push(`Rounds: ${labels}`)
    b.form.forEach((row) => {
      const seq = row.cells.map((c) => (c.empty ? '–' : c.dnf ? 'X' : c.pos)).join(', ')
      L.push(`${acr(row)}: ${seq}`)
    })
    L.push('')
    if (b.seasonComplete) {
      L.push('NEXT RACE: none — the season is complete.')
    } else if (b.nextRace) {
      L.push(`NEXT RACE: ${b.nextRace.meeting_name} at ${b.nextRace.circuit_short_name}, ${b.nextRace.country_name} (${new Date(b.nextRace.date_start).toDateString()}).`)
    }
    return L.join('\n')
  }