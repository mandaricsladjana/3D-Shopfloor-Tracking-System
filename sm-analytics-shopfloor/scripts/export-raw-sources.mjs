// Exports the dataset as *source-system extracts* — the raw layer of the data
// pipeline showcase (MES, QMS, CRM, CAPA, master data, shopfloor layout).
// The extracts deliberately carry typical source-data problems that the SQL
// staging layer cleans up (re-transmitted rows, inconsistent codes and casing,
// local date formats, test records). After cleaning they reconcile exactly to
// the model-ready tables written by export-powerbi.mjs.
//   node scripts/export-raw-sources.mjs [outDir]
import fs from 'node:fs'
import path from 'node:path'
import { DATA } from '../src/data/store.js'
import { LINES, ISSUES, CATEGORIES, SHIFTS, LINE_TYPES, fpyTarget, lineCode, PLANT_NAME } from '../src/data/config.js'
import { HALL, linePlacement } from '../src/components/scene/assets.js'
import { projectMarkers, RENDER_CAMERA, RENDER_SIZE } from '../src/powerbi/renderCamera.js'

const out = path.resolve(process.argv[2] || '../sm-analytics-powerbi/data-pipeline/01_source_extracts')
fs.mkdirSync(out, { recursive: true })

// Separate seeded RNG so the raw-layer noise never changes the business data.
function mulberry32(a) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rng = mulberry32(7741)

const esc = (v) => {
  if (v === null || v === undefined) return ''
  const s = String(v)
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
function write(name, cols, rows, sep = ',') {
  const lines = [cols.join(sep)]
  for (const r of rows) lines.push(cols.map((c) => esc(r[c])).join(sep))
  fs.writeFileSync(path.join(out, name), lines.join('\r\n') + '\r\n', 'utf8')
  console.log(`${name.padEnd(36)} ${String(rows.length).padStart(6)} rows`)
}
const pad = (n, w = 2) => String(n).padStart(w, '0')
const deDate = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` // MES exports in German format
const mesLine = (id) => `LINE-${id.slice(1)}` // MES uses LINE-01, QMS uses L01
const SHIFT_START = { A: 6, B: 14, C: 22 }
function shiftTimestamp(date, shift, minuteOffset) {
  // timestamp inside the shift; night shift C runs past midnight into the next day
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCMinutes(SHIFT_START[shift] * 60 + minuteOffset)
  return d.toISOString().slice(0, 19).replace('T', ' ')
}

// ---------- MES · production shift report ----------
// Problems: ~1.2% of rows re-transmitted by a later export batch (same natural key,
// new record id); shift code casing/whitespace drifts; dates as DD.MM.YYYY.
const mes = []
let mesId = 500001
for (const r of DATA.records) {
  const exportTs = shiftTimestamp(r.date, r.shift, 8 * 60 + 15)
  const row = {
    record_id: mesId++,
    plant_code: 'PN01',
    line_code: mesLine(r.lineId),
    production_date: deDate(r.date),
    shift_code: rng() < 0.03 ? ` ${r.shift.toLowerCase()} ` : r.shift,
    units_produced: r.produced,
    units_nok: r.defective,
    units_scrap: r.scrap,
    units_rework: r.rework,
    export_batch_ts: exportTs,
  }
  mes.push(row)
  if (rng() < 0.012) {
    // re-transmission: identical values, later batch timestamp
    mes.push({ ...row, record_id: mesId++, export_batch_ts: shiftTimestamp(r.date, r.shift, 8 * 60 + 15 + 47) })
  }
}
write('mes_production_shift_report.csv', ['record_id', 'plant_code', 'line_code', 'production_date', 'shift_code', 'units_produced', 'units_nok', 'units_scrap', 'units_rework', 'export_batch_ts'], mes, ';')

// ---------- QMS · defect event log (one row per detected defect) ----------
// Each defective unit has one PRIMARY defect that decides its disposition
// (scrap / rework); some units carry an additional SECONDARY defect.
// Problems: disposition casing drifts; a handful of test events from a training
// line (TEST) that must be excluded.
const LINE_BY_ID = Object.fromEntries(LINES.map((l) => [l.id, l]))
const qms = []
let evt = 1
const dispCase = (d) => {
  const x = rng()
  return x < 0.04 ? d.toLowerCase() : x < 0.07 ? d[0] + d.slice(1).toLowerCase() : d
}
for (const r of DATA.records) {
  for (const code of Object.keys(r.iss).sort()) {
    const [o, s, w] = r.iss[code]
    const issue = ISSUES[code]
    const ws = issue.workstation.split(' ')[0]
    const kinds = [...Array(s).fill(['PRIMARY', 'SCRAP']), ...Array(w).fill(['PRIMARY', 'REWORK']), ...Array(o - s - w).fill(['SECONDARY', ''])]
    for (const [role, disp] of kinds) {
      qms.push({
        event_id: `QE${pad(evt++, 7)}`,
        detected_at: shiftTimestamp(r.date, r.shift, Math.floor(rng() * 480)),
        shift_code: r.shift,
        line_code: r.lineId,
        workstation_code: ws,
        defect_code: code,
        defect_role: role,
        disposition: disp ? dispCase(disp) : '',
        inspector_id: `INS-${pad(1 + Math.floor(rng() * 24), 3)}`,
      })
    }
  }
}
for (let i = 0; i < 6; i++) {
  qms.push({ event_id: `QE${pad(evt++, 7)}`, detected_at: shiftTimestamp('2026-09-14', 'A', 30 + i * 11), shift_code: 'A', line_code: 'TEST', workstation_code: 'OP10', defect_code: 'TEST-01', defect_role: 'PRIMARY', disposition: 'SCRAP', inspector_id: 'INS-TRAIN' })
}
qms.sort((a, b) => (a.detected_at < b.detected_at ? -1 : a.detected_at > b.detected_at ? 1 : a.event_id < b.event_id ? -1 : 1))
write('qms_defect_events.csv', ['event_id', 'detected_at', 'shift_code', 'line_code', 'workstation_code', 'defect_code', 'defect_role', 'disposition', 'inspector_id'], qms)

// ---------- CRM · customer complaints ----------
write(
  'crm_customer_complaints.csv',
  ['complaint_no', 'received_on', 'customer_name', 'responsible_line', 'defect_code', 'qty_affected', 'claim_cost_eur', 'supplier_related', 'linked_8d'],
  DATA.complaints.map((c) => ({ complaint_no: c.id, received_on: c.date, customer_name: c.customer, responsible_line: c.lineId, defect_code: c.issueCode, qty_affected: c.qty, claim_cost_eur: c.cost.toFixed(2), supplier_related: c.supplierRelated ? 'Y' : 'N', linked_8d: c.eightD || '' })),
)

// ---------- CAPA · corrective actions and 8D reports ----------
write(
  'capa_corrective_actions.csv',
  ['ca_id', 'line_id', 'defect_code', 'trigger_source', 'action_description', 'owner_department', 'opened_on', 'due_on', 'closed_on', 'linked_8d'],
  DATA.actions.map((a) => ({ ca_id: a.id, line_id: a.lineId, defect_code: a.issueCode, trigger_source: a.source, action_description: a.action, owner_department: a.owner, opened_on: a.opened, due_on: a.due, closed_on: a.closed || '', linked_8d: a.eightD || '' })),
)
write(
  'capa_8d_reports.csv',
  ['report_id', 'line_id', 'defect_code', 'trigger_source', 'opened_on', 'due_on', 'closed_on', 'planned_duration_days', 'complaint_no'],
  DATA.eightDs.map((e) => ({ report_id: e.id, line_id: e.lineId, defect_code: e.issueCode, trigger_source: e.source, opened_on: e.opened, due_on: e.due, closed_on: e.closed || '', planned_duration_days: e.plannedDays, complaint_no: e.complaintId || '' })),
)

// ---------- Master data ----------
const markers = projectMarkers(LINES.length)
write(
  'md_production_lines.csv',
  ['line_id', 'line_no', 'line_code', 'area', 'line_type', 'product', 'hall_row', 'hall_slot', 'floor_x_m', 'floor_z_m', 'marker_map_x', 'marker_map_y', 'planned_units_per_shift', 'scrap_unit_cost_eur', 'rework_unit_cost_eur'],
  LINES.map((l, i) => {
    const p = linePlacement(i)
    return { line_id: l.id, line_no: l.no, line_code: lineCode(l), area: l.name, line_type: l.type, product: l.product, hall_row: p.row === 0 ? 'North' : 'South', hall_slot: (i % 5) + 1, floor_x_m: p.x, floor_z_m: p.z, marker_map_x: markers[i].x.toFixed(5), marker_map_y: markers[i].y.toFixed(5), planned_units_per_shift: l.shiftVolume, scrap_unit_cost_eur: l.scrapUnitCost.toFixed(2), rework_unit_cost_eur: l.reworkUnitCost.toFixed(2) }
  }),
)
write(
  'md_quality_targets.csv',
  ['line_id', 'valid_from', 'valid_to', 'target_ppm', 'target_scrap_pct', 'target_rework_pct', 'target_copq_per_unit_eur', 'target_fpy_pct'],
  LINES.map((l) => ({ line_id: l.id, valid_from: '2026-01-01', valid_to: '9999-12-31', target_ppm: l.targets.ppm, target_scrap_pct: l.targets.scrapRate, target_rework_pct: l.targets.reworkRate, target_copq_per_unit_eur: l.targets.copqPerUnit, target_fpy_pct: fpyTarget(l) })),
)
write(
  'md_defect_catalogue.csv',
  ['defect_code', 'line_id', 'description', 'category_id', 'workstation', 'supplier_name'],
  Object.values(ISSUES).map((i) => ({ defect_code: i.code, line_id: i.lineId, description: i.desc, category_id: i.category, workstation: i.workstation, supplier_name: i.supplier || '' })),
)
write('md_defect_categories.csv', ['category_id', 'category_name', 'short_name', 'sort_order', 'scrap_probability'], CATEGORIES.map((c, i) => ({ category_id: c.id, category_name: c.label, short_name: c.short, sort_order: i + 1, scrap_probability: c.scrapProb })))
write('md_shifts.csv', ['shift_code', 'shift_name', 'start_time', 'end_time', 'sort_order'], SHIFTS.map((s, i) => ({ shift_code: s.id, shift_name: s.label, start_time: s.hours.split('–')[0], end_time: s.hours.split('–')[1], sort_order: i + 1 })))
const ws = []
for (const [type, t] of Object.entries(LINE_TYPES)) t.workstations.forEach((w, i) => ws.push({ line_type: type, workstation_code: w.split(' ')[0], workstation_name: w.slice(w.indexOf(' ') + 1), sequence: i + 1 }))
write('md_workstations.csv', ['line_type', 'workstation_code', 'workstation_name', 'sequence'], ws)

// ---------- Shopfloor layout (digital-twin metadata for the 3D view) ----------
const layout = {
  plant: PLANT_NAME,
  units: 'metres',
  hall: { x_min: HALL.x0, x_max: HALL.x1, z_min: HALL.z0, z_max: HALL.z1, height: HALL.h },
  render: { image: 'shopfloor-3d.png', width_px: RENDER_SIZE.width * 2, height_px: RENDER_SIZE.height * 2, camera_position: RENDER_CAMERA.pos.map((v) => +v.toFixed(3)), camera_target: RENDER_CAMERA.target, fov_deg: RENDER_CAMERA.fov },
  lines: LINES.map((l, i) => {
    const p = linePlacement(i)
    return { line_id: l.id, label: lineCode(l), area: l.name, product: l.product, row: p.row === 0 ? 'North' : 'South', floor_position_m: { x: p.x, z: p.z }, facing: p.row === 0 ? 'south' : 'north', workstations: l.workstations, marker_image_xy: { x: +markers[i].x.toFixed(5), y: +markers[i].y.toFixed(5) } }
  }),
}
fs.writeFileSync(path.join(out, 'shopfloor_layout.json'), JSON.stringify(layout, null, 2))
console.log('shopfloor_layout.json written')
