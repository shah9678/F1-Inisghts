/* ============================================================
   OpenF1 API client
   Docs: https://openf1.org/   Base: https://api.openf1.org/v1
   Free, no API key required, CORS-enabled (works from the browser).
   ============================================================ */

   const BASE = 'https://api.openf1.org/v1'

   // Simple in-memory cache so we don't re-hit the API for the same query
   // within a session. Keyed by full URL.
   const cache = new Map()
   
   const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
   const backoff = (attempt) => 400 * 2 ** (attempt - 1) + Math.random() * 200
   
   function buildUrl(endpoint, params = {}) {
     const usp = new URLSearchParams()
     for (const [k, v] of Object.entries(params)) {
       if (v === undefined || v === null || v === '') continue
       usp.append(k, v)
     }
     const qs = usp.toString()
     return `${BASE}/${endpoint}${qs ? `?${qs}` : ''}`
   }
   
   async function get(endpoint, params = {}, { fresh = false } = {}) {
     const url = buildUrl(endpoint, params)
     if (!fresh && cache.has(url)) return cache.get(url)
   
     const maxAttempts = 4
     for (let attempt = 1; ; attempt++) {
       let res
       try {
         res = await fetch(url)
       } catch (e) {
         // transient network blip — retry a few times before giving up
         if (attempt < maxAttempts) { await sleep(backoff(attempt)); continue }
         throw new Error('Network error reaching OpenF1. Check your connection and retry.')
       }
   
       // OpenF1 rate-limits bursts with 429 — wait and retry
       if (res.status === 429 && attempt < maxAttempts) {
         await sleep(backoff(attempt))
         continue
       }
   
       if (!res.ok) {
         let detail = ''
         try {
           const body = await res.json()
           detail = body?.detail || ''
         } catch (_) { /* ignore */ }
         throw new Error(
           res.status === 429
             ? 'OpenF1 is rate-limiting requests right now — wait a moment and retry.'
             : `OpenF1 request failed (${res.status})${detail ? `: ${detail}` : ''}`
         )
       }
   
       const data = await res.json()
       if (!fresh) cache.set(url, data)
       return data
     }
   }
   
   /* ---- Endpoint wrappers ---------------------------------------------------- */
   
   export const api = {
     meetings: (params) => get('meetings', params),
     sessions: (params) => get('sessions', params),
     drivers: (params) => get('drivers', params),
     laps: (params) => get('laps', params),
     position: (params) => get('position', params),
     intervals: (params) => get('intervals', params),
     pit: (params) => get('pit', params),
     stints: (params) => get('stints', params),
     weather: (params) => get('weather', params),
     carData: (params) => get('car_data', params),
     raceControl: (params) => get('race_control', params),
     sessionResult: (params) => get('session_result', params),
     startingGrid: (params) => get('starting_grid', params),
   }
   
   /* ---- Higher-level helpers ------------------------------------------------- */
   
   // All race meetings for a season, sorted by date.
   export async function getSeason(year) {
     const meetings = await api.meetings({ year })
     return [...meetings].sort((a, b) => new Date(a.date_start) - new Date(b.date_start))
   }
   
   // The most recent meeting that has data (defaults to the latest year given).
   export async function getLatestMeeting(year) {
     const season = await getSeason(year)
     return season.length ? season[season.length - 1] : null
   }
   
   // All sessions for a meeting, sorted (Practice → Qualifying → Race).
   export async function getMeetingSessions(meetingKey) {
     const sessions = await api.sessions({ meeting_key: meetingKey })
     return [...sessions].sort((a, b) => new Date(a.date_start) - new Date(b.date_start))
   }
   
   // The headline race session for a meeting, falling back to whatever exists.
   export async function getRaceSession(meetingKey) {
     const sessions = await getMeetingSessions(meetingKey)
     return (
       sessions.find((s) => s.session_name === 'Race') ||
       sessions.find((s) => s.session_type === 'Race') ||
       sessions[sessions.length - 1] ||
       null
     )
   }
   
   // Map driver_number -> driver object for quick lookups.
   export async function getDriverMap(sessionKey) {
     const drivers = await api.drivers({ session_key: sessionKey })
     const map = new Map()
     for (const d of drivers) map.set(d.driver_number, d)
     return { list: drivers, map }
   }
   
   // Limited-concurrency runner so season-wide queries don't hammer the API.
   export async function mapLimit(items, limit, worker, onProgress) {
     const results = new Array(items.length)
     let index = 0
     let done = 0
     async function run() {
       while (index < items.length) {
         const i = index++
         try {
           results[i] = await worker(items[i], i)
         } catch (e) {
           results[i] = { error: e }
         }
         done++
         onProgress?.(done, items.length)
       }
     }
     await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run))
     return results
   }