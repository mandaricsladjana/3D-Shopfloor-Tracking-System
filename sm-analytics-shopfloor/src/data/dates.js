// Date helpers working on ISO 'YYYY-MM-DD' strings in UTC (no timezone drift).
const MS_DAY = 86400000
export const toDate = (s) => new Date(s + 'T00:00:00Z')
export const toISO = (d) => d.toISOString().slice(0, 10)
export const addDays = (s, n) => toISO(new Date(toDate(s).getTime() + n * MS_DAY))
export const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / MS_DAY)
export const dayOfWeek = (s) => toDate(s).getUTCDay() // 0 = Sunday

export function isoWeek(s) {
  const d = toDate(s)
  const day = (d.getUTCDay() + 6) % 7 // Monday = 0
  const monday = addDays(s, -day)
  const thursday = new Date(d.getTime() + (3 - day) * MS_DAY)
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((thursday - yearStart) / MS_DAY + 1) / 7)
  return { key: monday, label: `W${String(week).padStart(2, '0')}`, monday }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const fmtDay = (s) => `${s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1]}`
export const fmtDayYear = (s) => `${fmtDay(s)} ${s.slice(0, 4)}`
