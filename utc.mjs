// Parsing an ISO date without a time implies midnight in UTC.
export const save = day => new Date(day).toISOString()
export { load } from './example.mjs'
