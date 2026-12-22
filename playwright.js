import { attempt, matrix } from './core.js'

// One context per phase and zone. A fresh page per call avoids reusing a form.
export async function checkPages(browser, adapter, options = {}) {
  if (!browser?.newContext || typeof adapter?.save !== 'function' ||
      typeof adapter?.load !== 'function') throw new TypeError('Provide a browser and save/load functions.')
  return matrix(options, async (step, zone, values) => {
    const context = await browser.newContext({timezoneId:zone})
    try {
      const results = []
      for (const value of values) {
        const page = await context.newPage()
        try {
          const applied = await page.evaluate(tz =>
            new Intl.DateTimeFormat('en', {timeZone:tz}).resolvedOptions().timeZone ===
            new Intl.DateTimeFormat('en').resolvedOptions().timeZone, zone)
          if (!applied) throw new Error('Browser did not apply ' + zone)
          results.push(await attempt(step, () => adapter[step](page, value)))
        } finally { await page.close() }
      }
      return results
    } finally { await context.close() }
  })
}
