# DateRelay

A customer in Vietnam picks March 1, 2024. A teammate in Los Angeles opens the record and sees February 29. Both people can save a date and read it back correctly on their own machines.

DateRelay tests what happens **between** those machines. It runs your save function in one time zone, passes the stored value to your read function in another, and checks that the original calendar date survives.

[Try the interactive lab](https://zorroson2110.github.io/daterelay/) · [Releases](https://github.com/zorroson2110/daterelay/releases) · [Contribute](CONTRIBUTING.md)

Use it for dates that should stay the same everywhere, like a birthday. An appointment or flight may legitimately fall on different days in different cities.

## Quick start

With Node 22 or newer you can run the examples straight from a checkout. No install is needed.

```sh
git clone https://github.com/zorroson2110/daterelay.git
cd daterelay
node cli.js --demo --dates 2024-03-01 --zones Asia/Ho_Chi_Minh,America/Los_Angeles
```

The demo intentionally exits with code 1. It turns midnight on March 1 into an instant. Reading that instant in California gives February 29.

```text
1 of 4 checks failed.
2024-03-01 Asia/Ho_Chi_Minh → America/Los_Angeles · 2024-02-29
```

Compare that with `node cli.js plain.mjs`. This example preserves the calendar string in JSON and passes all 256 default checks.

## Test your code

Install the package in your project.

```sh
npm install --save-dev https://github.com/zorroson2110/daterelay/releases/download/v0.1.0/daterelay-0.1.0.tgz
```

Create a file called `date-adapter.mjs`. Replace these examples with your application's serialization and display functions.

```js
export function save(day) {
  return JSON.stringify({ birthday: day })
}

export function load(stored) {
  return JSON.parse(stored).birthday
}
```

Run `npx --no-install daterelay ./date-adapter.mjs` in CI. Add `--json` for the complete list of checks. Limit a run with `--dates 2024-02-29,2026-01-01` and `--zones UTC,Asia/Kathmandu,Europe/Berlin`.

| Exit | Meaning |
| --- | --- |
| 0 | Every read returned the expected calendar date |
| 1 | At least one date changed, a callback threw, or a callback returned an invalid value |
| 2 | The configuration, adapter import or worker failed |

Both functions can be async. Save receives a real `YYYY-MM-DD` date and returns a string of up to 4,096 UTF-16 units. Load receives that string and must return a calendar date in the same format. Each save batch and read batch runs in its own Node process with [TZ](https://nodejs.org/api/cli.html#tz) set before import. The parent process keeps its own time zone. The timeout is 15 seconds per batch.

Run only trusted local adapters. They run with your normal permissions and can read your environment. Use invented dates and test data. Reports include the date, zones and returned day. They omit the stored payload and callback exception text.

### Use a test runner

```js
import assert from 'node:assert/strict'
import { checkDates } from 'daterelay'

const result = await checkDates(new URL('./date-adapter.mjs', import.meta.url), {
  zones: ['America/New_York', 'UTC', 'Asia/Ho_Chi_Minh'],
  dates: ['2024-02-29', '2025-11-02'],
  timeoutMs: 10000
})
assert.deepEqual(result.rows.filter(r => r.status !== 'ok'), [])
```

Each row has `date`, `from`, `to`, `actual`, `delta` in calendar days and `status`. Use 1–100 distinct dates and 1–16 distinct IANA time zones. The default set includes a leap day, two US clock-change dates and New Year's Day. Eight zones cover whole-hour offsets, Nepal's fractional offset and opposite sides of the date line.

### Use Playwright

Install Playwright separately. Pass a browser and two callbacks to `checkPages`. This example stores the value of a native date input, then restores it on a different page. Replace the in-memory form with your own isolated test app when checking a real UI.

```js
import { test, expect } from '@playwright/test'
import { checkPages } from 'daterelay/playwright'

test('calendar date survives a change of city', async ({ browser }) => {
  async function dateField(page, value) {
    await page.setContent('<input type="date">')
    await page.fill('input', value)
    return page.inputValue('input')
  }
  const result = await checkPages(browser, { save: dateField, load: dateField }, {
    dates: ['2024-03-01'],
    zones: ['Asia/Ho_Chi_Minh', 'America/Los_Angeles']
  })
  expect(result.failures).toBe(0)
})
```

The helper opens a fresh page per call and a separate browser context per zone and phase. Pages in a batch share context storage. DateRelay closes the pages and contexts it creates. You own the browser. Playwright's own timeouts apply.

## How the lab works

The [lab](https://zorroson2110.github.io/daterelay/) compares three common storage choices for dates from 1970 through 2099. Click a cell to inspect the value and reproduce the route. Download `index.html` to run it offline. The lab models the supplied examples. Your own code runs only in the Node or Playwright checks.

For background, see [MDN's date parsing rules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date#date_time_string_format) and the [React DatePicker time zone guide](https://github.com/Hacker0x01/react-datepicker/blob/main/docs/timezone.md).
