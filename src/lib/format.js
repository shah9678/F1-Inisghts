/* Small formatting helpers shared across pages. */

// 91.743 (seconds) -> "1:31.743"
export function formatLapTime(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return '—'
  const m = Math.floor(seconds / 60)
  const s = seconds - m * 60
  const ss = s.toFixed(3).padStart(6, '0')
  return m > 0 ? `${m}:${ss}` : `${s.toFixed(3)}`
}

// Gap in seconds -> "+1.234" ; leader gets "Leader"
export function formatGap(gap, { leader = false } = {}) {
  if (leader) return 'LEADER'
  if (gap == null) return '—'
  if (typeof gap === 'string') return gap // e.g. "+1 LAP"
  return `+${gap.toFixed(3)}`
}

export function formatInterval(v) {
  if (v == null) return '—'
  if (typeof v === 'string') return v
  return `+${v.toFixed(3)}`
}

export function formatDate(iso, opts = { month: 'short', day: 'numeric' }) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(undefined, opts)
  } catch {
    return ''
  }
}

export function formatDateRange(startIso) {
  if (!startIso) return ''
  return new Date(startIso).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

// ISO country code (3-letter) -> emoji flag. OpenF1 gives 3-letter codes.
const ISO3_TO_ISO2 = {
  AUS: 'AU', AUT: 'AT', AZE: 'AZ', BHR: 'BH', BEL: 'BE', BRA: 'BR', CAN: 'CA',
  CHN: 'CN', GBR: 'GB', ESP: 'ES', FRA: 'FR', HUN: 'HU', ITA: 'IT', JPN: 'JP',
  MEX: 'MX', MCO: 'MC', NLD: 'NL', QAT: 'QA', SAU: 'SA', SGP: 'SG', RSA: 'ZA',
  KOR: 'KR', ARE: 'AE', USA: 'US', VNM: 'VN', PRT: 'PT', DEU: 'DE', GER: 'DE',
  CHE: 'CH', RUS: 'RU', TUR: 'TR', IND: 'IN', MYS: 'MY', THA: 'TH', UAE: 'AE',
}

export function flagFromCountryCode(code3) {
  if (!code3) return '🏁'
  const iso2 = ISO3_TO_ISO2[code3.toUpperCase()]
  if (!iso2) return '🏁'
  return iso2
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
}

// team_colour from API is a hex string WITHOUT the leading '#'.
export function teamColor(hexNoHash, fallback = '#9a9aab') {
  if (!hexNoHash) return fallback
  return hexNoHash.startsWith('#') ? hexNoHash : `#${hexNoHash}`
}

// Normalise compound names to a known class.
export function compoundClass(compound) {
  const known = ['SOFT', 'MEDIUM', 'HARD', 'INTERMEDIATE', 'WET']
  const c = (compound || '').toUpperCase()
  return known.includes(c) ? c : 'UNKNOWN'
}

export function compoundShort(compound) {
  const c = (compound || '').toUpperCase()
  return { SOFT: 'S', MEDIUM: 'M', HARD: 'H', INTERMEDIATE: 'I', WET: 'W' }[c] || '?'
}

export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
