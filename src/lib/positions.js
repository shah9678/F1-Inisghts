/**
 * Build a unified, downsampled time-series for the position-battle chart.
 *
 * @param {Array} rows      position rows: { date, driver_number, position }
 * @param {Map}   driverMap driver_number -> driver object
 * @param {number} samples  target number of x points (downsampled)
 * @returns {{ data: Array, drivers: Array }}
 *   data: [{ t: minutesFromStart, VER: 1, HAM: 2, ... }]
 *   drivers: [{ key, driver }]  (key = acronym used in data rows)
 */
export function buildPositionSeries(rows, driverMap, samples = 160) {
  if (!rows || rows.length === 0) return { data: [], drivers: [] }

  // group + sort each driver's events by time
  const byDriver = new Map()
  for (const r of rows) {
    if (r.position == null) continue
    const t = new Date(r.date).getTime()
    if (Number.isNaN(t)) continue
    if (!byDriver.has(r.driver_number)) byDriver.set(r.driver_number, [])
    byDriver.get(r.driver_number).push({ t, position: r.position })
  }
  for (const arr of byDriver.values()) arr.sort((a, b) => a.t - b.t)

  const allTimes = rows.map((r) => new Date(r.date).getTime()).filter((t) => !Number.isNaN(t))
  const t0 = Math.min(...allTimes)
  const t1 = Math.max(...allTimes)
  if (!isFinite(t0) || !isFinite(t1) || t1 <= t0) return { data: [], drivers: [] }

  const drivers = [...byDriver.keys()].map((num) => {
    const d = driverMap?.get(num)
    return { num, key: d?.name_acronym || `#${num}`, driver: d }
  })

  // forward-fill at evenly spaced sample times
  const data = []
  const cursors = new Map([...byDriver.keys()].map((num) => [num, 0]))
  for (let i = 0; i <= samples; i++) {
    const t = t0 + ((t1 - t0) * i) / samples
    const point = { t: +(((t - t0) / 60000)).toFixed(1) } // minutes from start
    for (const { num, key } of drivers) {
      const events = byDriver.get(num)
      let c = cursors.get(num)
      while (c + 1 < events.length && events[c + 1].t <= t) c++
      cursors.set(num, c)
      point[key] = events[c]?.t <= t ? events[c].position : null
    }
    data.push(point)
  }

  // order legend by final position
  drivers.sort((a, b) => {
    const pa = data[data.length - 1][a.key] ?? 99
    const pb = data[data.length - 1][b.key] ?? 99
    return pa - pb
  })

  return { data, drivers }
}
