// A deliberately broken date-only adapter. Replace these with your own helpers.
export function save(day) {
  return new Date(day + 'T00:00:00').toISOString()
}

export function load(stored) {
  const d = new Date(stored)
  const two = n => String(n).padStart(2, '0')
  return [String(d.getFullYear()).padStart(4, '0'), two(d.getMonth() + 1), two(d.getDate())].join('-')
}
