const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const fmtInt = (v) => nf0.format(Math.round(v || 0))
export const fmt1 = (v) => nf1.format(v || 0)
export const fmt2 = (v) => nf2.format(v || 0)
export const fmtPct = (v, d = 1) => `${(d === 2 ? nf2 : nf1).format(v || 0)}%`
export const fmtPpm = (v) => nf0.format(Math.round(v || 0))
export function fmtEur(v, compact = true) {
  const n = v || 0
  if (!compact) return `€${nf0.format(Math.round(n))}`
  if (Math.abs(n) >= 1e6) return `€${nf2.format(n / 1e6)}M`
  if (Math.abs(n) >= 1e3) return `€${nf1.format(n / 1e3)}k`
  return `€${nf0.format(Math.round(n))}`
}
export const fmtEur2 = (v) => `€${nf2.format(v || 0)}`
export function fmtCompact(v) {
  const n = v || 0
  if (Math.abs(n) >= 1e6) return `${nf2.format(n / 1e6)}M`
  if (Math.abs(n) >= 1e4) return `${nf1.format(n / 1e3)}k`
  return nf0.format(Math.round(n))
}

// Format by a metric "kind" (used by target tables and generic KPI rendering)
export function fmtBy(kind, v) {
  switch (kind) {
    case 'ppm':
      return fmtPpm(v)
    case 'pct2':
      return fmtPct(v, 2)
    case 'pct':
      return fmtPct(v)
    case 'eur':
      return fmtEur(v)
    case 'eur2':
      return fmtEur2(v)
    default:
      return fmtInt(v)
  }
}
