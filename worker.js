import { attempt } from './core.js'

process.once('message', async ({moduleURL, step, zone, values}) => {
  const expected = new Intl.DateTimeFormat('en', {timeZone:zone}).resolvedOptions().timeZone
  const current = () => new Intl.DateTimeFormat('en').resolvedOptions().timeZone
  if (current() !== expected) return process.send({zoneMismatch:true})
  try {
    const adapter = await import(moduleURL)
    if (typeof adapter.save !== 'function' || typeof adapter.load !== 'function') {
      return process.send({invalid:true})
    }
    const results = []
    for (const value of values) {
      results.push(await attempt(step, () => adapter[step](value)))
    }
    if (current() !== expected) return process.send({zoneMismatch:true})
    process.send({results})
  } catch { process.send({invalid:true}) }
})
