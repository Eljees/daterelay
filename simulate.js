import { isDay, zones } from './core.js'

const formats = new Map()
function local(instant, timeZone) {
  if (!formats.has(timeZone)) {
    formats.set(timeZone, new Intl.DateTimeFormat('en-GB', {
      timeZone, calendar:'gregory', numberingSystem:'latn', hourCycle:'h23',
      year:'numeric', month:'2-digit', day:'2-digit',
      hour:'2-digit', minute:'2-digit', second:'2-digit'
    }))
  }
  const p = Object.fromEntries(formats.get(timeZone).formatToParts(instant).map(x => [x.type,x.value]))
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':' + p.second
}

// Try the offsets on both sides of midnight. For a repeated midnight take
// the first occurrence. During a gap, advance by the size of the gap.
function midnight(day, zone) {
  const nominal = Date.parse(day + 'T00:00:00Z')
  const offsets = new Set()
  for (const hours of [-36, 0, 36]) {
    const t = nominal + hours * 3600000
    offsets.add(Date.parse(local(t,zone) + 'Z') - t)
  }
  const candidates = [...offsets].map(o => nominal-o).sort((a,b) => a-b)
  return candidates.find(t => local(t,zone) === day+'T00:00:00') ?? candidates.at(-1)
}

// The lab models the included examples only. The CLI runs actual adapter code.
export function simulate(day, mode) {
  if (!isDay(day) || day < '1970-01-01' || day > '2099-12-31') {
    throw new RangeError('Choose a complete date from 1970 through 2099.')
  }
  if (!['instant','utc','plain'].includes(mode)) throw new RangeError('Unknown storage choice.')
  return zones.flatMap(from => {
    const stamp = mode === 'instant' ? midnight(day,from) : Date.parse(day)
    const stored = mode === 'plain' ? day : new Date(stamp).toISOString()
    return zones.map(to => {
      const actual = mode === 'plain' ? day : local(stamp,to).slice(0,10)
      return {date:day,from,to,stored,actual,delta:(Date.parse(actual)-Date.parse(day))/86400000}
    })
  })
}
