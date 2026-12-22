#!/usr/bin/env node
import { checkDates } from './index.js'

const help = [
  'Usage: daterelay ./adapter.mjs [--dates YYYY-MM-DD,...] [--zones UTC,Asia/Tokyo,...] [--json]',
  '       daterelay --demo [--dates YYYY-MM-DD,...] [--zones UTC,Asia/Tokyo,...] [--json]',
  'Use a trusted local module that exports save(day) and load(stored).',
  'The demo deliberately loses dates. Exit 0 means pass, 1 means a failing case, 2 means setup failure.'
].join('\n')

function parse(args) {
  const options = {}
  let module, json = false
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--json') json = true
    else if (arg === '--dates' || arg === '--zones') {
      const key = arg.slice(2)
      if (!args[i+1] || options[key]) throw new Error(help)
      options[key] = args[++i].split(',').map(s => s.trim())
    } else if (arg === '--demo' && !module) module = new URL('./example.mjs', import.meta.url)
    else if (!module && !arg.startsWith('-')) module = arg
    else throw new Error(help)
  }
  if (!module) throw new Error(help)
  return {module, options, json}
}

const args = process.argv.slice(2)
if (args.includes('--help')) console.log(help)
else {
  try {
    const {module, options, json} = parse(args)
    const result = await checkDates(module, options)
    if (json) console.log(JSON.stringify(result, null, 2))
    else {
      console.log(result.failures + ' of ' + result.total + ' checks failed.')
      for (const r of result.rows.filter(r => r.status !== 'ok').slice(0, 12)) {
        console.log(r.date, r.from, '→', r.to, '·', r.actual ?? r.status)
      }
      if (result.failures > 12) console.log('Use --json for all cases.')
    }
    process.exitCode = result.ok ? 0 : 1
  } catch (error) {
    console.error(error.code === 'ENOENT' ? 'Adapter file not found.' : error.message)
    process.exitCode = 2
  }
}
