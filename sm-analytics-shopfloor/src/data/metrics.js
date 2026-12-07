// KPI engine. Every number shown in the UI is computed here from raw records.
//
//   Defect rate (PPM)  = defective units / produced units × 1,000,000
//   FPY %              = units passing first inspection / units inspected × 100
//   Scrap rate %       = scrapped units / produced units × 100
//   Rework rate %      = reworked units / produced units × 100
//   COPQ €             = scrap cost + rework cost + external failure cost (complaints)
//   Customer PPM       = complaint quantity / produced units × 1,000,000
//   DPU                = defect occurrences / produced units
import { LINES, LINE_BY_ID, ISSUES, CATEGORIES, SHIFTS, fpyTarget, DATA_END } from './config.js'
import { addDays, diffDays, isoWeek } from './dates.js'
import { eightDStep } from './generateData.js'

export const PRESETS = [
  { id: '7D', label: '7D', days: 7 },
  { id: '30D', label: '30D', days: 30 },
  { id: '90D', label: '90D', days: 90 },
  { id: '180D', label: '180D', days: 180 },
]
export const presetRange = (id) => {
  const p = PRESETS.find((x) => x.id === id)
  return { preset: id, start: addDays(DATA_END, -(p.days - 1)), end: DATA_END }
}
export const rangeDays = (r) => diffDays(r.start, r.end) + 1
export function previousRange(range, dataStart) {
  const n = rangeDays(range)
  const prev = { start: addDays(range.start, -n), end: addDays(range.start, -1) }
  return prev.start < dataStart ? null : prev
}

const inRange = (d, r) => d >= r.start && d <= r.end
const safeDiv = (a, b) => (b > 0 ? a / b : 0)

export function selectRecords(data, lineId, range) {
  return data.records.filter((r) => (!lineId || r.lineId === lineId) && inRange(r.date, range))
}
export function selectComplaints(data, lineId, range) {
  return data.complaints.filter((c) => (!lineId || c.lineId === lineId) && inRange(c.date, range))
}

export function sumRecords(recs) {
  const s = { produced: 0, defective: 0, passed: 0, scrap: 0, rework: 0, occurrences: 0, scrapCost: 0, reworkCost: 0 }
  for (const r of recs) {
    s.produced += r.produced
    s.defective += r.defective
    s.passed += r.passed
    s.scrap += r.scrap
    s.rework += r.rework
    s.occurrences += r.occurrences
    s.scrapCost += r.scrapCost
    s.reworkCost += r.reworkCost
  }
  return s
}

export function computeKpis(recs, complaints) {
  const s = sumRecords(recs)
  const externalCost = complaints.reduce((a, c) => a + c.cost, 0)
  const complaintQty = complaints.reduce((a, c) => a + c.qty, 0)
  const copq = s.scrapCost + s.reworkCost + externalCost
  return {
    ...s,
    externalCost,
    complaints: complaints.length,
    complaintQty,
    ppm: safeDiv(s.defective, s.produced) * 1e6,
    fpy: safeDiv(s.passed, s.produced) * 100,
    scrapRate: safeDiv(s.scrap, s.produced) * 100,
    reworkRate: safeDiv(s.rework, s.produced) * 100,
    dpu: safeDiv(s.occurrences, s.produced),
    copq,
    copqPerUnit: safeDiv(copq, s.produced),
    customerPpm: safeDiv(complaintQty, s.produced) * 1e6,
  }
}

// ---------- Targets & status ----------
export function targetChecks(k, line) {
  const t = line.targets
  return [
    { key: 'ppm', label: 'Defect rate (PPM)', actual: k.ppm, target: t.ppm, better: 'lower', fmt: 'ppm' },
    { key: 'fpy', label: 'First pass yield', actual: k.fpy, target: fpyTarget(line), better: 'higher', fmt: 'pct2' },
    { key: 'scrapRate', label: 'Scrap rate', actual: k.scrapRate, target: t.scrapRate, better: 'lower', fmt: 'pct2' },
    { key: 'reworkRate', label: 'Rework rate', actual: k.reworkRate, target: t.reworkRate, better: 'lower', fmt: 'pct2' },
    { key: 'copqPerUnit', label: 'COPQ per unit', actual: k.copqPerUnit, target: t.copqPerUnit, better: 'lower', fmt: 'eur2' },
  ].map((c) => ({ ...c, met: c.better === 'lower' ? c.actual <= c.target : c.actual >= c.target }))
}

// Green: within target · Yellow: up to 25 % above target · Red: more than 25 % above target
export function lineStatus(k, line) {
  const ppmRatio = safeDiv(k.ppm, line.targets.ppm)
  const scrapRatio = safeDiv(k.scrapRate, line.targets.scrapRate)
  const worst = Math.max(ppmRatio, scrapRatio)
  const level = k.produced === 0 ? 'none' : worst <= 1 ? 'green' : worst <= 1.25 ? 'yellow' : 'red'
  const driver = ppmRatio >= scrapRatio ? 'defect rate' : 'scrap rate'
  return { level, ppmRatio, scrapRatio, worst, driver }
}
export const STATUS_META = {
  green: { label: 'Within target', short: 'On target', color: '#0aac23', text: '#53c556' },
  yellow: { label: 'Requires attention', short: 'Attention', color: '#fbb315', text: '#fbb315' },
  red: { label: 'Critical quality issue', short: 'Critical', color: '#dc3c3d', text: '#eb6263' },
  none: { label: 'No production', short: 'No data', color: '#6b6b75', text: '#9c9ca6' },
}

// ---------- Breakdowns ----------
export function byCategory(recs) {
  const m = Object.fromEntries(CATEGORIES.map((c) => [c.id, { id: c.id, label: c.label, short: c.short, occurrences: 0, scrap: 0, rework: 0, scrapCost: 0, reworkCost: 0 }]))
  for (const r of recs) {
    const line = LINE_BY_ID[r.lineId]
    for (const code in r.iss) {
      const [o, s, w] = r.iss[code]
      const row = m[ISSUES[code].category]
      row.occurrences += o
      row.scrap += s
      row.rework += w
      row.scrapCost += s * line.scrapUnitCost
      row.reworkCost += w * line.reworkUnitCost
    }
  }
  return Object.values(m).sort((a, b) => b.occurrences - a.occurrences)
}

export function byShift(recs) {
  return SHIFTS.map((sh) => {
    const s = sumRecords(recs.filter((r) => r.shift === sh.id))
    return { id: sh.id, label: sh.label, hours: sh.hours, ...s, ppm: safeDiv(s.defective, s.produced) * 1e6, fpy: safeDiv(s.passed, s.produced) * 100 }
  })
}

export function byWorkstation(recs, line) {
  const m = Object.fromEntries(line.workstations.map((w) => [w, { workstation: w, short: w.split(' ')[0], occurrences: 0, scrap: 0, rework: 0 }]))
  for (const r of recs)
    for (const code in r.iss) {
      const row = m[ISSUES[code].workstation]
      row.occurrences += r.iss[code][0]
      row.scrap += r.iss[code][1]
      row.rework += r.iss[code][2]
    }
  const rows = Object.values(m).sort((a, b) => b.occurrences - a.occurrences)
  const total = rows.reduce((a, r) => a + r.occurrences, 0)
  let cum = 0
  for (const r of rows) {
    cum += r.occurrences
    r.share = safeDiv(r.occurrences, total) * 100
    r.cumShare = safeDiv(cum, total) * 100
  }
  return rows
}

export function byIssue(recs) {
  const m = {}
  for (const r of recs)
    for (const code in r.iss) {
      const row = (m[code] ||= { ...ISSUES[code], occurrences: 0, scrap: 0, rework: 0, days: new Set() })
      row.occurrences += r.iss[code][0]
      row.scrap += r.iss[code][1]
      row.rework += r.iss[code][2]
      row.days.add(r.date)
    }
  return Object.values(m).sort((a, b) => b.occurrences - a.occurrences)
}

// Time series by day or ISO week. Days without production (Sundays) are omitted.
export function timeSeries(recs, complaints, granularity = 'day') {
  const keyOf = granularity === 'week' ? (d) => isoWeek(d).key : (d) => d
  const m = new Map()
  const bucket = (key) => {
    if (!m.has(key)) m.set(key, { key, label: granularity === 'week' ? isoWeek(key).label : key, recs: [], complaints: [] })
    return m.get(key)
  }
  for (const r of recs) bucket(keyOf(r.date)).recs.push(r)
  for (const c of complaints) if (m.has(keyOf(c.date))) m.get(keyOf(c.date)).complaints.push(c)
  return [...m.values()]
    .sort((a, b) => (a.key < b.key ? -1 : 1))
    .map((b) => ({ key: b.key, label: b.label, ...computeKpis(b.recs, b.complaints) }))
}

// ---------- Quality management (corrective actions, 8D, repeats, suppliers) ----------
export function caState(a, asOf) {
  if (a.closed && a.closed <= asOf) return 'Closed'
  return a.due < asOf ? 'Overdue' : 'Open'
}

// Daily per-line index used for recurrence (corrective-action effectiveness) checks.
export function buildIndex(data) {
  const idx = {}
  for (const r of data.records) {
    const day = ((idx[r.lineId] ||= {})[r.date] ||= { produced: 0, iss: {} })
    day.produced += r.produced
    for (const code in r.iss) day.iss[code] = (day.iss[code] || 0) + r.iss[code][0]
  }
  return idx
}
function issueRate(idx, lineId, code, from, to) {
  let occ = 0
  let produced = 0
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const day = idx[lineId]?.[d]
    if (!day) continue
    produced += day.produced
    occ += day.iss[code] || 0
  }
  return { rate: safeDiv(occ, produced), produced, occ }
}

// A "repeat defect" is an issue whose corrective action was closed, yet the issue
// recurs afterwards at ≥ 90 % of its pre-action rate (failed effectiveness check).
export function repeatDefects(data, lineIds, range) {
  const out = []
  const seen = new Set()
  const asOf = range.end
  const closedCAs = data.actions.filter((a) => lineIds.has(a.lineId) && a.closed && a.closed <= addDays(asOf, -14) && a.source !== 'Customer complaint')
  for (const a of closedCAs.reverse()) {
    if (seen.has(a.issueCode)) continue
    const pre = issueRate(data.index, a.lineId, a.issueCode, addDays(a.opened, -42), addDays(a.opened, -1))
    const postStart = addDays(a.closed, 1)
    const post = issueRate(data.index, a.lineId, a.issueCode, postStart > range.start ? postStart : range.start, asOf)
    if (pre.produced === 0 || post.produced === 0 || pre.occ < 5) continue
    seen.add(a.issueCode)
    const ratio = safeDiv(post.rate, pre.rate)
    if (ratio >= 0.9 && post.occ >= 8 && postStart <= asOf) out.push({ ...ISSUES[a.issueCode], caId: a.id, closed: a.closed, ratio, postOcc: post.occ })
  }
  return out.sort((a, b) => b.postOcc - a.postOcc)
}

export function qualityManagement(data, lineIds, range) {
  const asOf = range.end
  const cas = data.actions
    .filter((a) => lineIds.has(a.lineId) && a.opened <= asOf)
    .map((a) => ({ ...a, state: caState(a, asOf), issue: ISSUES[a.issueCode] }))
  const openCAs = cas.filter((a) => a.state !== 'Closed')
  const overdue = openCAs.filter((a) => a.state === 'Overdue')
  const closedInPeriod = cas.filter((a) => a.state === 'Closed' && a.closed >= range.start)
  const eightDs = data.eightDs
    .filter((e) => lineIds.has(e.lineId) && e.opened <= asOf)
    .map((e) => ({ ...e, step: eightDStep(e, asOf), issue: ISSUES[e.issueCode] }))
  const open8D = eightDs.filter((e) => e.step !== 'Closed')
  const repeats = repeatDefects(data, lineIds, range)
  return {
    cas,
    openCAs,
    overdue,
    closedInPeriod,
    caList: [...openCAs, ...closedInPeriod].sort((a, b) => {
      const order = { Overdue: 0, Open: 1, Closed: 2 }
      return order[a.state] - order[b.state] || (a.due < b.due ? -1 : 1)
    }),
    eightDs,
    open8D,
    repeats,
    avgCloseDays: closedInPeriod.length ? closedInPeriod.reduce((s, a) => s + diffDays(a.opened, a.closed), 0) / closedInPeriod.length : null,
  }
}

export function supplierBreakdown(recs) {
  const issues = byIssue(recs)
  const total = issues.reduce((a, i) => a + i.occurrences, 0)
  const m = {}
  for (const i of issues) {
    if (!i.supplier) continue
    const row = (m[i.supplier] ||= { supplier: i.supplier, occurrences: 0, scrap: 0, issues: [] })
    row.occurrences += i.occurrences
    row.scrap += i.scrap
    row.issues.push(i.desc)
  }
  const rows = Object.values(m).sort((a, b) => b.occurrences - a.occurrences)
  const supplierOcc = rows.reduce((a, r) => a + r.occurrences, 0)
  return { rows, supplierOcc, total, share: safeDiv(supplierOcc, total) * 100 }
}

// ---------- One-stop summary for a line ----------
export function lineSummary(data, line, range) {
  const recs = selectRecords(data, line.id, range)
  const comps = selectComplaints(data, line.id, range)
  const kpis = computeKpis(recs, comps)
  const prev = previousRange(range, data.start)
  const prevKpis = prev ? computeKpis(selectRecords(data, line.id, prev), selectComplaints(data, line.id, prev)) : null
  const status = lineStatus(kpis, line)
  const checks = targetChecks(kpis, line)
  const qm = qualityManagement(data, new Set([line.id]), range)
  return { line, recs, complaints: comps, kpis, prevKpis, status, checks, targetsMet: checks.filter((c) => c.met).length, qm }
}

export function allLineSummaries(data, range) {
  return LINES.map((l) => lineSummary(data, l, range))
}
