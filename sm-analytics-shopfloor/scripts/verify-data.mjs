// Checks the dataset and KPI engine for mathematical consistency, then prints a line overview.
import { DATA } from '../src/data/store.js'
import { LINES, ISSUES } from '../src/data/config.js'
import { allLineSummaries, presetRange, byCategory, computeKpis, selectRecords, selectComplaints } from '../src/data/metrics.js'

let fails = 0
const check = (cond, msg) => { if (!cond) { fails++; if (fails < 20) console.error('FAIL', msg) } }
for (const r of DATA.records) {
  const sum = Object.values(r.iss).reduce((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0])
  check(r.scrap + r.rework === r.defective, `scrap+rework=defective ${r.lineId} ${r.date}`)
  check(r.passed === r.produced - r.defective, 'passed')
  check(sum[0] === r.occurrences && sum[1] === r.scrap && sum[2] === r.rework, 'issue cells sum')
  check(r.occurrences >= r.defective, 'occurrences >= defective')
  for (const code in r.iss) check(ISSUES[code].lineId === r.lineId, 'issue belongs to line')
}
const range = presetRange('90D')
const k = computeKpis(selectRecords(DATA, null, range), selectComplaints(DATA, null, range))
check(Math.abs(k.fpy - (100 - k.ppm / 1e4)) < 1e-9, 'FPY = 100 - PPM/1e4')
check(Math.abs(k.copq - (k.scrapCost + k.reworkCost + k.externalCost)) < 1e-6, 'COPQ sum')
const cats = byCategory(selectRecords(DATA, null, range))
check(cats.reduce((a, c) => a + c.occurrences, 0) === k.occurrences, 'category occurrences sum')
check(Math.abs(cats.reduce((a, c) => a + c.scrapCost + c.reworkCost, 0) - k.scrapCost - k.reworkCost) < 1e-6, 'category cost sum')
for (const a of DATA.actions) check(!a.closed || a.closed >= a.opened, 'CA closed after opened')

console.log(`records ${DATA.records.length}, complaints ${DATA.complaints.length}, CAs ${DATA.actions.length}, 8Ds ${DATA.eightDs.length}`)
for (const p of ['30D', '90D']) {
  console.log(`\n${p}: line  produced  ppm  target  fpy  scrap%  rework%  copq  copq/u  cc  status  met  openCA overdue open8D repeats`)
  for (const s of allLineSummaries(DATA, presetRange(p))) {
    const q = s.kpis
    console.log([s.line.id, q.produced, q.ppm.toFixed(0), s.line.targets.ppm, q.fpy.toFixed(2), q.scrapRate.toFixed(2) + '/' + s.line.targets.scrapRate, q.reworkRate.toFixed(2) + '/' + s.line.targets.reworkRate, Math.round(q.copq), q.copqPerUnit.toFixed(2) + '/' + s.line.targets.copqPerUnit, q.complaints, s.status.level, s.targetsMet, s.qm.openCAs.length, s.qm.overdue.length, s.qm.open8D.length, s.qm.repeats.length].join('  '))
  }
}
console.log(fails ? `\n${fails} checks FAILED` : '\nAll consistency checks passed')
process.exit(fails ? 1 : 0)
