// Deterministic synthetic dataset generator.
//
// Unit accounting per production record (line × date × shift):
//   produced       = units started & inspected
//   defective      = units failing first inspection (each has exactly one PRIMARY defect)
//   passed         = produced − defective              (first-pass good units)
//   scrap + rework = defective                          (every defective unit is either scrapped or reworked)
//   occurrences    = defect occurrences ≥ defective     (a unit can carry secondary defects)
//   scrapCost      = scrap × line scrap unit cost
//   reworkCost     = rework × line rework unit cost
import { LINES, SHIFTS, CATEGORY_BY_ID, DATA_END, DATA_DAYS, CUSTOMERS, CA_OWNERS, CA_ACTIONS, ISSUES } from './config.js'
import { addDays, dayOfWeek, diffDays } from './dates.js'

function mulberry32(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const normal = (rng) => Math.sqrt(-2 * Math.log(rng() || 1e-9)) * Math.cos(2 * Math.PI * rng())
function poisson(rng, lambda) {
  if (lambda <= 0) return 0
  if (lambda > 40) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * normal(rng)))
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= rng()
  } while (p > L)
  return k - 1
}
function pickWeighted(rng, weights, total) {
  let r = rng() * total
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r <= 0) return i
  }
  return weights.length - 1
}

function trendFactor(kind, d, t) {
  switch (kind) {
    case 'improving':
      return 1.32 - 0.5 * t
    case 'deteriorating':
      return t < 0.68 ? 0.95 : 0.95 + 2.6 * (t - 0.68)
    case 'incident':
      return d >= 158 && d <= 172 ? 2.1 : 1 + 0.05 * Math.sin(d / 9)
    case 'creeping':
      return 0.86 + 0.34 * t
    case 'seasonal':
      return 1 + 0.12 * Math.sin(2 * Math.PI * t * 3.2)
    default:
      return 1 + 0.04 * Math.sin(d / 11)
  }
}

export function generateData(seed = 20261204) {
  const rng = mulberry32(seed)
  const start = addDays(DATA_END, -(DATA_DAYS - 1))
  const dates = Array.from({ length: DATA_DAYS }, (_, i) => addDays(start, i))

  // ---------- 1. Internal corrective actions (they change future defect rates) ----------
  const actions = []
  let caSeq = 1
  const issueEffects = {} // code -> [{from, to, factor}]
  for (const line of LINES) {
    const severity = Math.sqrt(line.baseRate / 0.01)
    let day = Math.floor(rng() * 10) - 20 // first CA may predate the window
    while (day < DATA_DAYS) {
      day += Math.max(4, Math.round((14 / severity) * (0.5 + rng())))
      if (day >= DATA_DAYS) break
      const weights = line.issues.map((i) => i.weight)
      const issue = line.issues[pickWeighted(rng, weights, weights.reduce((a, b) => a + b, 0))]
      const opened = addDays(start, day)
      const median = line.slowCA ? 40 : 24
      const duration = Math.round(median * Math.exp(0.45 * normal(rng)))
      const closedRaw = addDays(opened, Math.max(6, duration))
      const closed = closedRaw <= DATA_END ? closedRaw : null
      const effective = rng() > (line.slowCA ? 0.4 : 0.25)
      actions.push({
        id: `CA-26-${String(caSeq++).padStart(4, '0')}`,
        lineId: line.id,
        issueCode: issue.code,
        source: rng() < 0.18 ? 'Process audit' : 'Internal defect',
        action: CA_ACTIONS[issue.category],
        owner: issue.supplier ? 'Supplier Quality' : CA_OWNERS[Math.floor(rng() * 4)],
        opened,
        due: addDays(opened, 21 + Math.floor(rng() * 4) * 7),
        closed,
        requires8D: rng() < 0.22,
        effective,
      })
      const fx = (issueEffects[issue.code] ||= [])
      fx.push({ from: opened, to: closed || '9999-12-31', factor: 0.85 })
      if (closed) fx.push({ from: closed, to: '9999-12-31', factor: effective ? 0.7 : 1.0 })
    }
  }
  const issueFactor = (code, date) => {
    const fx = issueEffects[code]
    if (!fx) return 1
    let f = 1
    for (const e of fx) if (date > e.from && date <= e.to) f *= e.factor
    return Math.max(0.55, f)
  }

  // ---------- 2. Production records ----------
  const records = []
  for (const line of LINES) {
    const issues = line.issues
    for (let d = 0; d < DATA_DAYS; d++) {
      const date = dates[d]
      const dow = dayOfWeek(date)
      if (dow === 0) continue // no production on Sundays
      const shifts = dow === 6 ? SHIFTS.slice(0, 2) : SHIFTS
      const t = d / (DATA_DAYS - 1)
      const trend = trendFactor(line.trend, d, t)
      const dayNoise = Math.exp(0.16 * normal(rng))
      const hot = Math.max(0, trend - 1) * 3.2 // deterioration concentrates on the "hot" issue
      const weights = issues.map((iss, i) => iss.weight * issueFactor(iss.code, date) * (i === line.hotIssue ? 1 + hot : 1))
      const wTotal = weights.reduce((a, b) => a + b, 0)
      // corrective actions lower the overall rate in proportion to the issue weight they remove
      const caScale = issues.reduce((a, iss) => a + iss.weight * issueFactor(iss.code, date), 0) / issues.reduce((a, i) => a + i.weight, 0)
      for (const shift of shifts) {
        const produced = Math.round(line.shiftVolume * shift.volumeFactor * (dow === 6 ? 0.82 : 1) * (0.93 + 0.1 * rng()))
        const rate = line.baseRate * trend * shift.defectFactor * dayNoise * (0.88 + 0.24 * rng()) * caScale
        const defective = Math.min(produced, poisson(rng, produced * rate))
        const iss = {}
        let scrap = 0
        let rework = 0
        let occurrences = 0
        for (let u = 0; u < defective; u++) {
          const issue = issues[pickWeighted(rng, weights, wTotal)]
          const cell = (iss[issue.code] ||= [0, 0, 0]) // [occurrences, scrap, rework]
          cell[0]++
          occurrences++
          if (rng() < CATEGORY_BY_ID[issue.category].scrapProb) {
            cell[1]++
            scrap++
          } else {
            cell[2]++
            rework++
          }
          if (rng() < 0.13) {
            // secondary defect on the same unit: an occurrence, not an extra defective unit
            const second = issues[pickWeighted(rng, weights, wTotal)]
            ;(iss[second.code] ||= [0, 0, 0])[0]++
            occurrences++
          }
        }
        records.push({
          lineId: line.id,
          date,
          shift: shift.id,
          produced,
          defective,
          passed: produced - defective,
          scrap,
          rework,
          occurrences,
          scrapCost: scrap * line.scrapUnitCost,
          reworkCost: rework * line.reworkUnitCost,
          iss,
        })
      }
    }
  }

  // ---------- 3. Customer complaints (external failures) ----------
  const complaints = []
  let ccSeq = 1
  for (const line of LINES) {
    const recs = records.filter((r) => r.lineId === line.id)
    for (let w = 0; w < DATA_DAYS; w += 7) {
      const wkStart = dates[w]
      const wkEnd = dates[Math.min(w + 6, DATA_DAYS - 1)]
      const weekRecs = recs.filter((r) => r.date >= wkStart && r.date <= wkEnd)
      const defective = weekRecs.reduce((a, r) => a + r.defective, 0)
      const n = poisson(rng, defective * line.escape)
      for (let k = 0; k < n; k++) {
        const weights = line.issues.map((i) => i.weight)
        const issue = line.issues[pickWeighted(rng, weights, weights.reduce((a, b) => a + b, 0))]
        const date = dates[Math.min(w + Math.floor(rng() * 7), DATA_DAYS - 1)]
        if (dayOfWeek(date) === 0) continue
        const qty = Math.max(2, Math.round(18 * Math.exp(0.9 * normal(rng))))
        const cost = Math.round(1800 + qty * (line.scrapUnitCost * 0.6 + 25))
        complaints.push({
          id: `CC-26-${String(ccSeq++).padStart(4, '0')}`,
          lineId: line.id,
          date,
          issueCode: issue.code,
          category: issue.category,
          customer: CUSTOMERS[Math.floor(rng() * CUSTOMERS.length)],
          qty,
          cost, // sorting, replacement, logistics & handling
          supplierRelated: !!issue.supplier,
        })
      }
    }
  }
  complaints.sort((a, b) => (a.date < b.date ? -1 : 1))

  // ---------- 4. 8D reports & complaint-driven corrective actions ----------
  const eightDs = []
  let edSeq = 1
  const add8D = (lineId, issueCode, opened, source, complaintId, slow) => {
    const dur = Math.round((slow ? 58 : 42) * Math.exp(0.35 * normal(rng)))
    const closedRaw = addDays(opened, Math.max(20, dur))
    const ed = {
      id: `8D-26-${String(edSeq++).padStart(3, '0')}`,
      lineId,
      issueCode,
      opened,
      due: addDays(opened, 60),
      closed: closedRaw <= DATA_END ? closedRaw : null,
      plannedDays: Math.max(20, dur),
      source,
      complaintId,
    }
    eightDs.push(ed)
    return ed
  }
  for (const c of complaints) {
    const line = LINES.find((l) => l.id === c.lineId)
    const ed = add8D(c.lineId, c.issueCode, c.date, 'Customer complaint', c.id, line.slowCA)
    c.eightD = ed.id
    const caOpened = addDays(c.date, 2)
    const dur = Math.round((line.slowCA ? 42 : 26) * Math.exp(0.4 * normal(rng)))
    const closedRaw = addDays(caOpened, Math.max(7, dur))
    actions.push({
      id: `CA-26-${String(caSeq++).padStart(4, '0')}`,
      lineId: c.lineId,
      issueCode: c.issueCode,
      source: 'Customer complaint',
      action: CA_ACTIONS[c.category],
      owner: ISSUES[c.issueCode].supplier ? 'Supplier Quality' : 'Quality Engineering',
      opened: caOpened,
      due: addDays(caOpened, 28),
      closed: closedRaw <= DATA_END ? closedRaw : null,
      requires8D: true,
      effective: true,
      eightD: ed.id,
    })
  }
  for (const a of actions) {
    if (a.requires8D && !a.eightD && a.opened >= start) {
      const line = LINES.find((l) => l.id === a.lineId)
      a.eightD = add8D(a.lineId, a.issueCode, a.opened, a.source, null, line.slowCA).id
    }
  }
  actions.sort((a, b) => (a.opened < b.opened ? -1 : 1))

  return { start, end: DATA_END, dates, records, complaints, actions, eightDs }
}

// 8D discipline reached at a given as-of date (D1 … D8, "Closed").
export function eightDStep(ed, asOf) {
  if (ed.closed && ed.closed <= asOf) return 'Closed'
  const elapsed = diffDays(ed.opened, asOf)
  const step = Math.min(8, 1 + Math.floor((elapsed / ed.plannedDays) * 8))
  return `D${Math.max(1, step)}`
}
