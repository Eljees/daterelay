// A date without a time stays a calendar date throughout the round trip.
export const save = day => JSON.stringify({day})
export const load = stored => JSON.parse(stored).day
