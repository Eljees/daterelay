import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkDates, dates, zones } from 'daterelay'
import { checkPages } from 'daterelay/playwright'
import {simulate} from './simulate.js'
import { plan, isDay } from './core.js'

const demo = new URL('./example.mjs', import.meta.url)
const control = new URL('./plain.mjs', import.meta.url)
const options = {dates:['2024-03-01'], zones:['Asia/Ho_Chi_Minh', 'America/Los_Angeles']}

function fixture(t, text) {
  const folder = mkdtempSync(join(tmpdir(), 'daterelay test-'))
  t.after(() => rmSync(folder, {recursive:true, force:true}))
  const path = join(folder, 'app.mjs')
  writeFileSync(path, text)
  return path
}

test('validates format, actual calendar days, limits and zones', () => {
  for (const day of ['2024-02-29','0001-01-01','0099-12-31','2000-02-29']) assert.ok(isDay(day))
  for (const day of ['1900-02-29','2025-02-29','0000-01-01','2024-2-01','2026-04-31',null]) {
    assert.equal(isDay(day),false)
  }
  for (const bad of [{dates:[]},{zones:['Local']},{zones:['Not/A_Zone']},
    {zones:['UTC','UTC']},{dates:['2024-02-30']},{dates:['2025-01-01','2025-01-01']}]) {
    assert.throws(() => plan(bad))
  }
})

test('calendar strings survive each writer and reader without changing the parent TZ', async () => {
  const original = process.env.TZ
  const r = await checkDates(control)
  assert.equal(r.total, dates.length * zones.length ** 2)
  assert.equal(r.failures,0)
  assert.ok(r.ok)
  assert.equal(process.env.TZ,original)
})

test('same-zone successes would hide the leap-day regression', async () => {
  const r = await checkDates(demo, options)
  assert.equal(r.failures,1)
  assert.deepEqual(r.rows.filter(row => row.delta), [{
    date:'2024-03-01', from:'Asia/Ho_Chi_Minh', to:'America/Los_Angeles',
    status:'day-shift', actual:'2024-02-29', delta:-1
  }])
})

test('the date line can shift a midnight instant back two days', async () => {
  const r = await checkDates(demo, {zones:['Pacific/Kiritimati','Pacific/Pago_Pago'],dates:['2026-01-01']})
  const shifts = r.rows.map(row => row.delta).sort((a,b)=>a-b)
  assert.deepEqual(shifts,[-2,0,0,1])
})

test('async adapters run in their requested zone, and payloads and error messages stay private', async t => {
  const path = fixture(t, [
    "export async function save(day) { return 'private-' + day }",
    "export async function load(data) {",
    " if (new Date().getTimezoneOffset() < 0) throw Error(data)",
    " return data.slice(8)",
    "}"
  ].join('\n'))
  const r = await checkDates(path, options)
  assert.equal(r.failures,2)
  assert.equal(r.rows.filter(i=>i.status==='load-error').length,2)
  assert.doesNotMatch(JSON.stringify(r),/private-/)
})

test('invalid writes are not read and invalid dates are reported', async t => {
  const path = fixture(t, [
    "export function save(s) { if (s.endsWith('01')) throw Error(); return s.endsWith('02') ? 2 : s }",
    "export const load = () => '2025-02-29'"
  ].join('\n'))
  const r = await checkDates(path, {zones:['UTC'],dates:['2025-01-01','2025-01-02','2025-01-03']})
  assert.deepEqual(r.rows.map(row=>row.status),['save-error','invalid-storage','invalid-date'])
  assert.ok(r.rows.every(row=>row.actual===null && row.delta===null))
})

test('invalid adapter and hung worker are setup failures', async t => {
  const empty = fixture(t, 'export const other = 1')
  await assert.rejects(checkDates(empty, options), /adapter exports/)
  const hung = fixture(t, 'export function save(){while(true){}}; export const load = s => s')
  await assert.rejects(checkDates(hung,{...options,timeoutMs:300}), /Timed out/)
})

test('CLI exit codes and JSON output', () => {
  const run = (...args) => spawnSync(process.execPath, ['cli.js',...args], {encoding:'utf8'})
  const flags = ['--dates','2024-03-01','--zones',options.zones.join(','),'--json']
  const r = run('--demo',...flags)
  assert.equal(r.status,1)
  assert.equal(JSON.parse(r.stdout).failures,1)
  assert.equal(run('plain.mjs',...flags).status,0)
  assert.equal(run('plain.mjs','--dates','2025-11-31').status,2)
  assert.equal(run('--help').status,0)
})

test('browser helper closes pages and contexts when callbacks fail', async () => {
  let pages = 0, contexts = 0
  const stub = {newContext: async () => {
    contexts++
    return {close:()=>contexts--,newPage:async()=>{
      pages++
      return {evaluate:async()=>true,close:()=>pages--}
    }}
  }}
  const r = await checkPages(stub,{save:()=> 'x',load:()=>{throw Error()}},options)
  assert.equal(r.failures,4)
  assert.equal(pages,0)
  assert.equal(contexts,0)
})

test('the offline grid agrees with each real Node adapter across 1,152 cases', async () => {
  const days = ['2024-03-01','2025-03-09','2025-11-02','2026-01-01','1986-01-01','1994-12-31']
  for (const [mode,filename] of [['instant','example'],['utc','utc'],['plain','plain']]) {
    const result = await checkDates(new URL('./'+filename+'.mjs',import.meta.url), {dates:days})
    const predictions = days.flatMap(day=>simulate(day,mode))
    for (const row of result.rows) {
      const predicted = predictions.find(p=>p.date===row.date && p.from===row.from && p.to===row.to)
      assert.equal(predicted.actual,row.actual,JSON.stringify(row))
      assert.equal(predicted.delta,row.delta)
    }
  }
})
