// The first date is a leap day. The next two straddle US clock changes.
export const dates = Object.freeze(['2024-02-29', '2025-03-09', '2025-11-02', '2026-01-01'])
export const zones = Object.freeze([
  'Pacific/Pago_Pago', 'America/Los_Angeles', 'America/New_York', 'UTC',
  'Europe/Berlin', 'Asia/Kathmandu', 'Asia/Ho_Chi_Minh', 'Pacific/Kiritimati'
])

export function isDay(value) {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) ||
      value.slice(0,4) === '0000') return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value
}

function uniqueList(input, limit, label) {
  if (!Array.isArray(input) || !input.length || input.length > limit ||
      new Set(input).size !== input.length || !Array.from(input).every(s => typeof s === 'string')) {
    throw new TypeError('Choose 1 to ' + limit + ' distinct ' + label + '.')
  }
  return [...input]
}

export function plan(options = {}) {
  const days = uniqueList(options.dates ?? dates, 100, 'dates')
  const places = uniqueList(options.zones ?? zones, 16, 'time zones')
  if (!days.every(isDay)) throw new RangeError('Expected real dates in YYYY-MM-DD format.')
  for (const zone of places) {
    if (!/^(UTC|[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+){1,2})$/.test(zone)) {
      throw new RangeError('Use UTC or an IANA time zone such as America/Chicago.')
    }
    new Intl.DateTimeFormat('en', {timeZone:zone})
  }
  return {dates:days, zones:places}
}

// A payload is opaque to DateRelay. Never copy it into a diagnostic.
export async function attempt(step, action) {
  try {
    const value = await action()
    if (step === 'save' && (typeof value !== 'string' || value.length > 4096)) {
      return {problem:'invalid-storage'}
    }
    if (step === 'load' && !isDay(value)) return {problem:'invalid-date'}
    return {value}
  } catch {
    return {problem:step + '-error'}
  }
}

// Save once per origin and date. Batch the reads by destination.
export async function matrix(options, runBatch) {
  const spec = plan(options)
  const work = []
  for (const from of spec.zones) {
    const saved = await runBatch('save', from, spec.dates)
    spec.dates.forEach((date, i) => work.push({date, from, saved:saved[i]}))
  }
  const inputs = work.filter(r => !r.saved.problem).map(r => r.saved.value)
  const rows = []
  for (const to of spec.zones) {
    const read = inputs.length ? await runBatch('load', to, inputs) : []
    let cursor = 0
    for (const {date, from, saved} of work) {
      const result = saved.problem ? saved : read[cursor++]
      const actual = result.problem ? null : result.value
      const delta = actual === null ? null : (Date.parse(actual) - Date.parse(date)) / 86400000
      const status = result.problem ?? (delta === 0 ? 'ok' : 'day-shift')
      rows.push({date, from, to, actual, delta, status})
    }
  }
  const failures = rows.filter(r => r.status !== 'ok').length
  return {...spec, ok:failures === 0, total:rows.length, failures, rows}
}
