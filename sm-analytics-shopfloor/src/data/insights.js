// Line comparison + rule-based insight generation. Nothing here is hardcoded:
// every sentence is derived from the KPI engine for the selected period.
import { LINES, CATEGORY_BY_ID, lineCode, fpyTarget } from './config.js'
import { allLineSummaries, byCategory, selectRecords, selectComplaints, computeKpis, supplierBreakdown, byIssue } from './metrics.js'
import { fmtPct, fmtPpm, fmtEur, fmtInt } from '../utils/format.js'

const lname = (l) => `Line ${String(l.no).padStart(2, '0')} (${l.name})`
const max = (arr, f) => arr.reduce((a, b) => (f(b) > f(a) ? b : a))
const min = (arr, f) => arr.reduce((a, b) => (f(b) < f(a) ? b : a))

export function buildComparison(data, range) {
  const rows = allLineSummaries(data, range).map((s) => {
    const k = s.kpis
    const t = s.line.targets
    const ratios = {
      ppm: k.ppm / t.ppm,
      scrap: k.scrapRate / t.scrapRate,
      rework: k.reworkRate / t.reworkRate,
      copq: k.copqPerUnit / t.copqPerUnit,
    }
    // Performance index: mean actual/target ratio (1.00 = exactly on target, lower is better)
    const perfIndex = (ratios.ppm + ratios.scrap + ratios.rework + ratios.copq) / 4
    const trend = s.prevKpis && s.prevKpis.ppm > 0 ? (k.ppm - s.prevKpis.ppm) / s.prevKpis.ppm : null
    const reasons = []
    let attention = 0
    if (ratios.ppm > 1) (attention += 2 * (ratios.ppm - 1)), reasons.push(`defect rate ${fmtPct((ratios.ppm - 1) * 100, 0)} above target`)
    if (ratios.scrap > 1) (attention += 1.5 * (ratios.scrap - 1)), reasons.push(`scrap rate ${fmtPct((ratios.scrap - 1) * 100, 0)} above target`)
    if (trend !== null && trend > 0.05) (attention += 1.2 * trend), reasons.push(`PPM up ${fmtPct(trend * 100)} vs prior period`)
    if (s.qm.overdue.length) (attention += 0.2 * s.qm.overdue.length), reasons.push(`${s.qm.overdue.length} overdue corrective action${s.qm.overdue.length > 1 ? 's' : ''}`)
    if (k.complaints) (attention += 0.15 * k.complaints), reasons.push(`${k.complaints} customer complaint${k.complaints > 1 ? 's' : ''}`)
    if (s.qm.repeats.length) (attention += 0.08 * s.qm.repeats.length), reasons.push(`${s.qm.repeats.length} repeat defect${s.qm.repeats.length > 1 ? 's' : ''}`)
    return { ...s, ratios, perfIndex, trend, attention, reasons, achievement: (s.targetsMet / s.checks.length) * 100 }
  })
  return {
    rows,
    best: min(rows, (r) => r.perfIndex),
    worst: max(rows, (r) => r.perfIndex),
    highestCopq: max(rows, (r) => r.kpis.copq),
    highestPpm: max(rows, (r) => r.kpis.ppm),
    attention: max(rows, (r) => r.attention),
  }
}

// severity: critical | warning | info | positive
export function plantInsights(data, range, cmp) {
  const rows = cmp.rows
  const recs = selectRecords(data, null, range)
  const plant = computeKpis(recs, selectComplaints(data, null, range))
  const out = []
  if (!plant.produced) return out

  // 1. Scrap-cost concentration
  const topScrap = max(rows, (r) => r.kpis.scrapCost)
  out.push({
    id: 'scrap-share',
    severity: topScrap.kpis.scrapCost / plant.scrapCost > 0.25 ? 'critical' : 'warning',
    lineId: topScrap.line.id,
    text: `${lname(topScrap.line)} accounts for the highest share of total scrap cost: ${fmtPct((topScrap.kpis.scrapCost / plant.scrapCost) * 100)} (${fmtEur(topScrap.kpis.scrapCost)} of ${fmtEur(plant.scrapCost)}).`,
  })

  // 2. Highest defect rate
  const hp = cmp.highestPpm
  out.push({
    id: 'ppm',
    severity: hp.ratios.ppm > 1.25 ? 'critical' : hp.ratios.ppm > 1 ? 'warning' : 'info',
    lineId: hp.line.id,
    text: `${lname(hp.line)} has the highest defect rate at ${fmtPpm(hp.kpis.ppm)} PPM — ${hp.ratios.ppm > 1 ? `${fmtPct((hp.ratios.ppm - 1) * 100)} above` : `${fmtPct((1 - hp.ratios.ppm) * 100)} below`} its ${fmtPpm(hp.line.targets.ppm)} PPM target.`,
  })

  // 3. Lowest FPY
  const lf = min(rows, (r) => r.kpis.fpy)
  out.push({
    id: 'fpy',
    severity: lf.kpis.fpy < fpyTarget(lf.line) ? 'warning' : 'info',
    lineId: lf.line.id,
    text: `${lname(lf.line)} has the lowest first-pass yield at ${fmtPct(lf.kpis.fpy, 2)} (target ${fmtPct(fpyTarget(lf.line), 2)}).`,
  })

  // 4. Largest defect category
  const cats = byCategory(recs)
  const topCat = cats[0]
  const catLine = max(rows, (r) => byCategory(r.recs).find((c) => c.id === topCat.id)?.occurrences || 0)
  out.push({
    id: 'category',
    severity: 'info',
    text: `${topCat.label} represent the largest category of internal quality failures: ${fmtPct((topCat.occurrences / plant.occurrences) * 100)} of ${fmtInt(plant.occurrences)} defect occurrences, led by ${lname(catLine.line)}.`,
    lineId: catLine.line.id,
  })

  // 5. Lines below FPY target
  const below = rows.filter((r) => r.kpis.fpy < fpyTarget(r.line))
  out.push({
    id: 'below-fpy',
    severity: below.length >= 3 ? 'critical' : below.length ? 'warning' : 'positive',
    text: below.length
      ? `${below.length === 1 ? 'One production line is' : `${numWord(below.length)} production lines are`} currently below FPY target: ${below.map((r) => `L${String(r.line.no).padStart(2, '0')}`).join(', ')}.`
      : 'All ten production lines are meeting their first-pass-yield targets.',
  })

  // 6. Trend vs prior period
  const withTrend = rows.filter((r) => r.trend !== null)
  if (withTrend.length) {
    const worse = max(withTrend, (r) => r.trend)
    const better = min(withTrend, (r) => r.trend)
    if (worse.trend > 0.05)
      out.push({ id: 'deteriorating', severity: worse.trend > 0.2 ? 'critical' : 'warning', lineId: worse.line.id, text: `${lname(worse.line)} shows the strongest deterioration: defect rate up ${fmtPct(worse.trend * 100)} versus the previous period of equal length.` })
    if (better.trend < -0.05)
      out.push({ id: 'improving', severity: 'positive', lineId: better.line.id, text: `${lname(better.line)} is the most improved line: defect rate down ${fmtPct(-better.trend * 100)} versus the previous period.` })
  }

  // 7. COPQ concentration (Pareto)
  const sorted = [...rows].sort((a, b) => b.kpis.copq - a.kpis.copq)
  const top3 = sorted.slice(0, 3)
  const top3Share = top3.reduce((a, r) => a + r.kpis.copq, 0) / plant.copq
  out.push({
    id: 'copq-pareto',
    severity: 'info',
    text: `Three lines (${top3.map((r) => `L${String(r.line.no).padStart(2, '0')}`).join(', ')}) generate ${fmtPct(top3Share * 100)} of plant COPQ (${fmtEur(plant.copq)}); prioritise cost-reduction projects there.`,
  })

  // 8. Overdue corrective actions
  const overdueTotal = rows.reduce((a, r) => a + r.qm.overdue.length, 0)
  if (overdueTotal) {
    const mo = max(rows, (r) => r.qm.overdue.length)
    out.push({ id: 'overdue', severity: overdueTotal >= 5 ? 'critical' : 'warning', lineId: mo.line.id, text: `${overdueTotal} corrective action${overdueTotal > 1 ? 's are' : ' is'} overdue plant-wide; ${lname(mo.line)} holds the most (${mo.qm.overdue.length}).` })
  } else out.push({ id: 'overdue', severity: 'positive', text: 'No corrective actions are overdue at the end of the selected period.' })

  // 9. Supplier quality
  const sup = supplierBreakdown(recs)
  if (sup.rows.length)
    out.push({ id: 'supplier', severity: sup.share > 12 ? 'warning' : 'info', text: `Supplier-related defects account for ${fmtPct(sup.share)} of internal defect occurrences; ${sup.rows[0].supplier} is the largest contributor (${fmtInt(sup.rows[0].occurrences)} occurrences).` })

  // 10. External failures
  if (plant.complaints) {
    const mc = max(rows, (r) => r.kpis.complaints)
    out.push({ id: 'external', severity: plant.complaints > 10 ? 'warning' : 'info', lineId: mc.line.id, text: `${plant.complaints} customer complaint${plant.complaints > 1 ? 's' : ''} (${fmtInt(plant.complaintQty)} parts, ${fmtPpm(plant.customerPpm)} customer PPM) cost ${fmtEur(plant.externalCost)}; ${lname(mc.line)} has the most (${mc.kpis.complaints}).` })
  } else out.push({ id: 'external', severity: 'positive', text: 'No customer complaints were received in the selected period.' })

  // 11. Repeat defects
  const rep = rows.reduce((a, r) => a + r.qm.repeats.length, 0)
  if (rep) {
    const mr = max(rows, (r) => r.qm.repeats.length)
    out.push({ id: 'repeats', severity: 'warning', lineId: mr.line.id, text: `${rep} defect${rep > 1 ? 's have' : ' has'} recurred after corrective-action closure (failed effectiveness check); ${lname(mr.line)} leads with ${mr.qm.repeats.length}.` })
  }

  // 12. Top single issue plant-wide
  const topIssue = byIssue(recs)[0]
  if (topIssue)
    out.push({ id: 'top-issue', severity: 'info', lineId: topIssue.lineId, text: `Top recurring issue plant-wide: “${topIssue.desc}” on Line ${topIssue.lineId.slice(1)} (${fmtInt(topIssue.occurrences)} occurrences, ${CATEGORY_BY_ID[topIssue.category].label.toLowerCase()}).` })

  const order = { critical: 0, warning: 1, info: 2, positive: 3 }
  return out.sort((a, b) => order[a.severity] - order[b.severity])
}

function numWord(n) {
  return ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] || String(n)
}

export { lname, LINES, lineCode }
