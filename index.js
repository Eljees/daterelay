import { fork } from 'node:child_process'
import { realpath } from 'node:fs/promises'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { matrix } from './core.js'
export { dates, zones } from './core.js'

function batch(moduleURL, timeoutMs, step, zone, values) {
  return new Promise((resolve, reject) => {
    const child = fork(new URL('./worker.js', import.meta.url), [], {
      env:{...process.env, TZ:zone}, execArgv:[],
      stdio:['ignore', 'ignore', 'ignore', 'ipc']
    })
    let done = false
    const timer = setTimeout(() => finish('Timed out'), timeoutMs)
    function finish(error, response) {
      if (done) return
      done = true
      clearTimeout(timer)
      if (child.exitCode === null) child.kill('SIGKILL')
      if (error) reject(new Error(error + ' during ' + step + ' in ' + zone))
      else resolve(response)
    }
    child.once('error', () => finish('Worker failed'))
    child.once('exit', () => finish('Worker exited without results'))
    child.once('message', reply => {
      if (!Array.isArray(reply?.results) || reply.results.length !== values.length) {
        finish(reply?.zoneMismatch ? 'Runtime did not apply TZ' : 'Cannot load adapter exports')
      } else finish(null, reply.results)
    })
    child.send({moduleURL, step, zone, values}, err => { if (err) finish('Could not start batch') })
  })
}

export async function checkDates(adapter, options = {}) {
  const timeoutMs = options.timeoutMs ?? 15000
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 600000) {
    throw new RangeError('timeoutMs must be 1–600000 per batch.')
  }
  const path = adapter instanceof URL ? fileURLToPath(adapter) : adapter
  const moduleURL = pathToFileURL(await realpath(path)).href
  return matrix(options, (step, zone, values) => batch(moduleURL, timeoutMs, step, zone, values))
}
