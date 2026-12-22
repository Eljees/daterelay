export type Options = {dates?: readonly string[], zones?: readonly string[]}
export type Result = {
  date: string
  from: string
  to: string
  actual: string | null
  delta: number | null
  status: 'ok' | 'day-shift' | 'save-error' | 'load-error' | 'invalid-storage' | 'invalid-date'
}
export type Report = {
  dates: string[], zones: string[], total: number, failures: number, ok: boolean, rows: Result[]
}
export const dates: readonly string[]
export const zones: readonly string[]
export function checkDates(adapter: string | URL, options?: Options & {timeoutMs?: number}): Promise<Report>
