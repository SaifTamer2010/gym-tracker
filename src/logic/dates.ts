const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO() {
  return toISODate(new Date())
}

export function fromISODate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(iso: string) {
  return fromISODate(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Start of the training week. The schedule starts on Saturday. */
export function weekStartISO(today = new Date()) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const back = (d.getDay() + 1) % 7 // Sat → 0, Sun → 1, … Fri → 6
  d.setDate(d.getDate() - back)
  return toISODate(d)
}

/**
 * Parses sheet dates: "18/12" (no year), "18/12/2026", "2026-12-18".
 * With no year, uses this year, or last year if that date would be in the future.
 */
export function parseSheetDate(raw: string, today = new Date()): string | null {
  const s = raw.trim()
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (m) return valid(+m[1], +m[2], +m[3])
  m = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/.exec(s)
  if (!m) return null
  const day = +m[1]
  const month = +m[2]
  if (m[3]) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    return valid(y, month, day)
  }
  let year = today.getFullYear()
  const candidate = new Date(year, month - 1, day)
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
  if (candidate > tomorrow) year -= 1
  return valid(year, month, day)
}

function valid(y: number, m: number, d: number) {
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  return toISODate(date)
}
