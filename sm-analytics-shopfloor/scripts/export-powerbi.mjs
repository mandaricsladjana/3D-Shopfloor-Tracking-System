// Exports the deterministic dataset to CSV tables for the Power BI semantic model,
// plus reference KPI values (from the web app's own KPI engine) used to validate DAX.
//   node scripts/export-powerbi.mjs [outDir]
import fs from 'node:fs'
import path from 'node:path'
import { DATA } from '../src/data/store.js'
import { LINES, ISSUES, CATEGORIES, SHIFTS, fpyTarget, lineCode } from '../src/data/config.js'
import { addDays } from '../src/data/dates.js'
import { presetRange, allLineSummaries, computeKpis, selectRecords, selectComplaints, byCategory } from '../src/data/metrics.js'
import { buildComparison, plantInsights } from '../src/data/insights.js'
import { projectMarkers } from '../src/powerbi/renderCamera.js'

const out = path.resolve(process.argv[2] || '../sm-analytics-powerbi/data')
fs.mkdirSync(out, { recursive: true })

const esc = (v) => {
  if (v === null || v === undefined) return ''
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
function write(name, cols, rows) {
  const lines = [cols.join(',')]
  for (const r of rows) lines.push(cols.map((c) => esc(r[c])).join(','))
  fs.writeFileSync(path.join(out, name), lines.join('\r\n') + '\r\n', 'utf8')
  console.log(`${name.padEnd(24)} ${rows.length} rows`)
}

// ---------- Dimensions ----------
const markers = projectMarkers(LINES.length)
write(
  'Line.csv',
  ['LineID', 'LineNo', 'LineCode', 'LineShort', 'LineName', 'LineLabel', 'LineType', 'Product', 'ScrapUnitCost', 'ReworkUnitCost', 'TargetPPM', 'TargetScrapPct', 'TargetReworkPct', 'TargetCOPQPerUnit', 'TargetFPYPct', 'MapX', 'MapY'],
  LINES.map((l, i) => ({
    LineID: l.id,
    LineNo: l.no,
    LineCode: lineCode(l),
    LineShort: `L${String(l.no).padStart(2, '0')}`,
    LineName: l.name,
    LineLabel: `L${String(l.no).padStart(2, '0')} · ${l.name}`,
    LineType: l.type,
    Product: l.product,
    ScrapUnitCost: l.scrapUnitCost,
    ReworkUnitCost: l.reworkUnitCost,
    TargetPPM: l.targets.ppm,
    TargetScrapPct: l.targets.scrapRate,
    TargetReworkPct: l.targets.reworkRate,
    TargetCOPQPerUnit: l.targets.copqPerUnit,
    TargetFPYPct: fpyTarget(l),
    MapX: markers[i].x.toFixed(5),
    MapY: markers[i].y.toFixed(5),
  })),
)
write(
  'Issue.csv',
  ['IssueCode', 'LineID', 'Description', 'CategoryID', 'Workstation', 'WorkstationCode', 'Supplier'],
  Object.values(ISSUES).map((i) => ({
    IssueCode: i.code,
    LineID: i.lineId,
    Description: i.desc,
    CategoryID: i.category,
    Workstation: i.workstation,
    WorkstationCode: i.workstation.split(' ')[0],
    Supplier: i.supplier || '',
  })),
)
write('Category.csv', ['CategoryID', 'Category', 'CategoryShort', 'SortOrder'], CATEGORIES.map((c, i) => ({ CategoryID: c.id, Category: c.label, CategoryShort: c.short, SortOrder: i + 1 })))
write('Shift.csv', ['ShiftID', 'Shift', 'Hours', 'SortOrder'], SHIFTS.map((s, i) => ({ ShiftID: s.id, Shift: s.label, Hours: s.hours, SortOrder: i + 1 })))

// ---------- Facts ----------
write(
  'Production.csv',
  ['LineID', 'Date', 'ShiftID', 'Produced', 'Defective', 'Passed', 'Scrap', 'Rework', 'Occurrences', 'ScrapCost', 'ReworkCost'],
  DATA.records.map((r) => ({ LineID: r.lineId, Date: r.date, ShiftID: r.shift, Produced: r.produced, Defective: r.defective, Passed: r.passed, Scrap: r.scrap, Rework: r.rework, Occurrences: r.occurrences, ScrapCost: r.scrapCost, ReworkCost: r.reworkCost })),
)
const lineById = Object.fromEntries(LINES.map((l) => [l.id, l]))
const detail = []
for (const r of DATA.records)
  for (const code in r.iss) {
    const [o, s, w] = r.iss[code]
    const l = lineById[r.lineId]
    detail.push({ Date: r.date, ShiftID: r.shift, IssueCode: code, Occurrences: o, ScrapUnits: s, ReworkUnits: w, ScrapCost: s * l.scrapUnitCost, ReworkCost: w * l.reworkUnitCost })
  }
write('DefectDetail.csv', ['Date', 'ShiftID', 'IssueCode', 'Occurrences', 'ScrapUnits', 'ReworkUnits', 'ScrapCost', 'ReworkCost'], detail)
write(
  'Complaints.csv',
  ['ComplaintID', 'LineID', 'Date', 'IssueCode', 'Customer', 'Qty', 'Cost', 'SupplierRelated', 'EightDID'],
  DATA.complaints.map((c) => ({ ComplaintID: c.id, LineID: c.lineId, Date: c.date, IssueCode: c.issueCode, Customer: c.customer, Qty: c.qty, Cost: c.cost, SupplierRelated: c.supplierRelated ? 'Yes' : 'No', EightDID: c.eightD || '' })),
)

// Pre-action defect rate of each internal CA's issue (42 days before opening):
// the fixed half of the repeat-defect effectiveness check. The post-closure half
// depends on the selected period and is computed in DAX.
function preRate(a) {
  let occ = 0
  let produced = 0
  for (let d = addDays(a.opened, -42); d <= addDays(a.opened, -1); d = addDays(d, 1)) {
    const day = DATA.index[a.lineId]?.[d]
    if (!day) continue
    produced += day.produced
    occ += day.iss[a.issueCode] || 0
  }
  return { occ, produced }
}
write(
  'CorrectiveActions.csv',
  ['CAID', 'LineID', 'IssueCode', 'Source', 'Action', 'Owner', 'Opened', 'Due', 'Closed', 'EightDID', 'PreOccurrences', 'PreProduced'],
  DATA.actions.map((a) => {
    const pre = preRate(a)
    return { CAID: a.id, LineID: a.lineId, IssueCode: a.issueCode, Source: a.source, Action: a.action, Owner: a.owner, Opened: a.opened, Due: a.due, Closed: a.closed || '', EightDID: a.eightD || '', PreOccurrences: pre.occ, PreProduced: pre.produced }
  }),
)
write(
  'EightD.csv',
  ['EightDID', 'LineID', 'IssueCode', 'Source', 'Opened', 'Due', 'Closed', 'PlannedDays', 'ComplaintID'],
  DATA.eightDs.map((e) => ({ EightDID: e.id, LineID: e.lineId, IssueCode: e.issueCode, Source: e.source, Opened: e.opened, Due: e.due, Closed: e.closed || '', PlannedDays: e.plannedDays, ComplaintID: e.complaintId || '' })),
)

// ---------- Reference values for DAX validation ----------
const reference = {}
for (const p of ['30D', '90D']) {
  const range = presetRange(p)
  const plant = computeKpis(selectRecords(DATA, null, range), selectComplaints(DATA, null, range))
  const cmp = buildComparison(DATA, range)
  const sums = allLineSummaries(DATA, range)
  reference[p] = {
    range,
    plant: { produced: plant.produced, defective: plant.defective, ppm: plant.ppm, fpy: plant.fpy, copq: plant.copq, complaints: plant.complaints, externalCost: plant.externalCost },
    topCategory: byCategory(selectRecords(DATA, null, range))[0].label,
    lines: Object.fromEntries(
      sums.map((s) => {
        const row = cmp.rows.find((r) => r.line.id === s.line.id)
        return [s.line.id, { ppm: +s.kpis.ppm.toFixed(1), fpy: +s.kpis.fpy.toFixed(3), copq: s.kpis.copq, status: s.status.level, openCA: s.qm.openCAs.length, overdue: s.qm.overdue.length, open8D: s.qm.open8D.length, repeats: s.qm.repeats.length, perfIndex: +row.perfIndex.toFixed(4), attention: +row.attention.toFixed(4), targetsMet: s.targetsMet }]
      }),
    ),
    best: cmp.best.line.id,
    worst: cmp.worst.line.id,
    highestCopq: cmp.highestCopq.line.id,
    highestPpm: cmp.highestPpm.line.id,
    attention: cmp.attention.line.id,
    insights: plantInsights(DATA, range, cmp).map((i) => `[${i.severity}] ${i.text}`),
  }
}
fs.writeFileSync(path.join(out, '..', 'reference-values.json'), JSON.stringify(reference, null, 2))
console.log('reference-values.json written')
