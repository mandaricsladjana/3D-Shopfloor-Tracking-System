import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from 'recharts'
import { Boxes, Bug, BadgeCheck, Trash2, Wrench, Euro, ClipboardList, Siren, ArrowDownRight, ArrowUpRight, Minus, LayoutDashboard, Factory, ShieldCheck } from 'lucide-react'
import { DATA } from '../data/store'
import { LINES, lineCode, PLANT_NAME } from '../data/config'
import { computeKpis, selectRecords, selectComplaints, previousRange, qualityManagement, supplierBreakdown, byCategory, STATUS_META, caState } from '../data/metrics'
import { buildComparison, plantInsights } from '../data/insights'
import { fmtDay, diffDays } from '../data/dates'
import { fmtInt, fmtPct, fmtPpm, fmtEur, fmt2 } from '../utils/format'
import { Card, ChartTooltip, Legend, SectionTitle, CHART, rangeLabel } from './ui'
import { TrendCharts, CategoryChart } from './dashboard/DefectAnalysis'
import { QMStats, StateBadge } from './dashboard/QualityManagementPanel'
import ManagementInsights from './ManagementInsights'

const axisProps = { stroke: CHART.axis, tick: CHART.tick, tickLine: false }

export default function ManagementOverview({ range, onOpenLine }) {
  const m = useMemo(() => {
    const recs = selectRecords(DATA, null, range)
    const comps = selectComplaints(DATA, null, range)
    const k = computeKpis(recs, comps)
    const prev = previousRange(range, DATA.start)
    const pk = prev ? computeKpis(selectRecords(DATA, null, prev), selectComplaints(DATA, null, prev)) : null
    const cmp = buildComparison(DATA, range)
    const insights = plantInsights(DATA, range, cmp)
    const qm = qualityManagement(DATA, new Set(LINES.map((l) => l.id)), range)
    const prevQm = prev ? qualityManagement(DATA, new Set(LINES.map((l) => l.id)), prev) : null
    const supplier = supplierBreakdown(recs)
    // Volume-weighted plant targets (each line's target weighted by its production volume)
    const ppmTarget = cmp.rows.reduce((a, r) => a + r.line.targets.ppm * r.kpis.produced, 0) / Math.max(1, k.produced)
    const plantLine = { targets: { ppm: ppmTarget } }
    const cats = byCategory(recs)
    return { recs, comps, k, pk, cmp, insights, qm, prevQm, supplier, plantLine, cats }
  }, [range])
  const { k, pk, cmp, insights, qm, prevQm, supplier, plantLine, recs, comps, cats } = m
  const critical = cmp.rows.filter((r) => r.status.level === 'red')
  const attention = cmp.rows.filter((r) => r.status.level === 'yellow')

  const tiles = [
    { icon: Boxes, label: 'Total production volume', value: fmtInt(k.produced), unit: 'units', d: rel(k.produced, pk?.produced), better: 'neutral' },
    { icon: Bug, label: 'Total plant defects', value: fmtInt(k.defective), unit: 'defective units', sub: `${fmtPpm(k.ppm)} PPM · ${fmtInt(k.occurrences)} occurrences`, d: rel(k.defective, pk?.defective), better: 'lower' },
    { icon: BadgeCheck, label: 'Overall plant FPY', value: fmtPct(k.fpy, 2), sub: `target ${fmtPct(100 - plantLine.targets.ppm / 1e4, 2)} (volume-weighted)`, d: pp(k.fpy, pk?.fpy), better: 'higher', bad: k.fpy < 100 - plantLine.targets.ppm / 1e4 },
    { icon: Trash2, label: 'Total scrap cost', value: fmtEur(k.scrapCost), sub: `${fmtInt(k.scrap)} units scrapped · ${fmtPct(k.scrapRate, 2)}`, d: rel(k.scrapCost, pk?.scrapCost), better: 'lower' },
    { icon: Wrench, label: 'Total rework cost', value: fmtEur(k.reworkCost), sub: `${fmtInt(k.rework)} units reworked · ${fmtPct(k.reworkRate, 2)}`, d: rel(k.reworkCost, pk?.reworkCost), better: 'lower' },
    { icon: Euro, label: 'Total COPQ', value: fmtEur(k.copq), sub: `incl. ${fmtEur(k.externalCost)} external · €${k.copqPerUnit.toFixed(2)}/unit`, d: rel(k.copq, pk?.copq), better: 'lower' },
    { icon: ClipboardList, label: 'Open corrective actions', value: fmtInt(qm.openCAs.length), sub: `${qm.overdue.length} overdue · ${qm.open8D.length} open 8D reports`, d: prevQm ? { v: qm.openCAs.length - prevQm.openCAs.length, txt: `${Math.abs(qm.openCAs.length - prevQm.openCAs.length)}` } : null, better: 'lower' },
    { icon: Siren, label: 'Critical production lines', value: critical.length, unit: 'of 10', sub: critical.length ? critical.map((r) => `L${String(r.line.no).padStart(2, '0')}`).join(', ') + ` · ${attention.length} need attention` : `${attention.length} need attention`, tone: critical.length ? 'crit' : 'ok' },
  ]

  // COPQ by defect category (internal costs) for the cost Pareto
  const catCost = cats.map((c) => ({ ...c, cost: c.scrapCost + c.reworkCost })).filter((c) => c.cost > 0).sort((a, b) => b.cost - a.cost)
  const overdueList = qm.overdue.slice().sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 8)

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 p-6 fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-caps">Quality department · plant level</div>
          <h1 className="font-display text-[26px] text-white">Management overview</h1>
          <p className="text-[12.5px] text-ink-3">{PLANT_NAME} · {rangeLabel(range)}{pk ? ' · deltas vs previous period' : ''}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => <PlantTile key={t.label} t={t} />)}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <ManagementInsights insights={insights} onOpenLine={onOpenLine} title="Quality management insights" />
        </div>
        <div className="space-y-3 xl:col-span-2">
          <Card title="Line status" subtitle="Click a line to open its dashboard">
            <div className="grid grid-cols-5 gap-2">
              {cmp.rows.map((r) => {
                const meta = STATUS_META[r.status.level]
                return (
                  <button key={r.line.id} onClick={() => onOpenLine(r.line.id)} className="rounded-lg border px-2 py-2 text-left transition hover:brightness-125" style={{ borderColor: `${meta.color}40`, background: `${meta.color}10` }}>
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[12px] tracking-wide text-white">L{String(r.line.no).padStart(2, '0')}</span>
                      <span className="h-1.5 w-1.5 rounded-full glow-dot" style={{ color: meta.color, background: meta.color }} />
                    </div>
                    <div className="truncate text-[10px] text-ink-3">{r.line.name}</div>
                    <div className="mt-1 text-[11px] text-ink tnum">{(r.kpis.ppm / 1000).toFixed(1)}k <span className="text-ink-3">PPM</span></div>
                    <div className="text-[10.5px] tnum" style={{ color: meta.text }}>{fmtPct(r.kpis.fpy, 2)}</div>
                  </button>
                )
              })}
            </div>
            <div className="mt-2.5 flex gap-3 text-[11px] text-ink-3">
              {['green', 'yellow', 'red'].map((l) => (
                <span key={l} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: STATUS_META[l].color }} />
                  {STATUS_META[l].label} ({cmp.rows.filter((r) => r.status.level === l).length})
                </span>
              ))}
            </div>
          </Card>
          <Card title="COPQ composition" subtitle={`${fmtEur(k.copq)} total cost of poor quality`}>
            <div className="flex h-3 overflow-hidden rounded-full">
              {[
                ['Scrap', k.scrapCost, CHART.s2],
                ['Rework', k.reworkCost, CHART.s1],
                ['External', k.externalCost, CHART.s3],
              ].map(([n, v, c]) => (
                <div key={n} title={`${n}: ${fmtEur(v)}`} style={{ width: `${(v / k.copq) * 100}%`, background: c }} className="border-r-2 border-panel last:border-0" />
              ))}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-[11.5px]">
              {[
                ['Scrap', k.scrapCost, CHART.s2],
                ['Rework', k.reworkCost, CHART.s1],
                ['External', k.externalCost, CHART.s3],
              ].map(([n, v, c]) => (
                <div key={n}>
                  <div className="flex items-center gap-1.5 text-ink-3"><span className="h-2 w-2 rounded-sm" style={{ background: c }} />{n}</div>
                  <div className="text-ink tnum">{fmtEur(v)} <span className="text-ink-3">· {fmtPct((v / k.copq) * 100, 0)}</span></div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <SectionTitle icon={Factory}>Plant quality performance</SectionTitle>
      <TrendCharts key={range.preset + range.start} recs={recs} complaints={comps} line={plantLine} range={range} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <CategoryChart recs={recs} />
        <Card title="Internal failure cost by defect category" subtitle="Scrap + rework cost · where quality money is lost">
          <Legend items={[{ label: 'Scrap cost', color: CHART.s2 }, { label: 'Rework cost', color: CHART.s1 }]} />
          <ResponsiveContainer width="100%" height={Math.max(160, catCost.length * 32)}>
            <BarChart data={catCost} layout="vertical" margin={{ top: 6, right: 60, bottom: 0, left: 0 }} barCategoryGap={7}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="label" width={150} {...axisProps} axisLine={false} tick={{ ...CHART.tick, fill: '#b5b5c0' }} />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<ChartTooltip rows={(p) => [
                { name: 'Scrap cost', value: fmtEur(p.scrapCost), color: CHART.s2 },
                { name: 'Rework cost', value: fmtEur(p.reworkCost), color: CHART.s1 },
                { name: 'Total', value: fmtEur(p.cost) },
                { name: 'Share of internal COPQ', value: fmtPct((p.cost / (k.scrapCost + k.reworkCost)) * 100) },
              ]} />} />
              <Bar dataKey="scrapCost" stackId="c" fill={CHART.s2} maxBarSize={18} stroke="#121216" strokeWidth={1} />
              <Bar dataKey="reworkCost" stackId="c" fill={CHART.s1} radius={[0, 4, 4, 0]} maxBarSize={18} stroke="#121216" strokeWidth={1}>
                <LabelList dataKey="cost" position="right" formatter={(v) => fmtEur(v)} style={{ fill: '#a3a3ad', fontSize: 11 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <SectionTitle icon={ShieldCheck}>Quality management system</SectionTitle>
      <QMStats qm={qm} kpis={k} supplier={supplier} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Card title="Overdue corrective actions" subtitle={`Escalation list as of ${fmtDay(range.end)} · oldest first`}>
          {overdueList.length ? (
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-edge text-left text-[10.5px] uppercase tracking-wider text-ink-3">
                  <th className="pb-1.5 font-normal">ID</th><th className="pb-1.5 font-normal">Line</th><th className="pb-1.5 font-normal">Issue</th><th className="pb-1.5 font-normal">Owner</th><th className="pb-1.5 text-right font-normal">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {overdueList.map((a) => (
                  <tr key={a.id} onClick={() => onOpenLine(a.lineId)} className="cursor-pointer border-b border-white/[0.04] hover:bg-white/[0.03]">
                    <td className="py-1.5 pr-2 text-ink-2 tnum">{a.id}</td>
                    <td className="py-1.5 pr-2 font-display tracking-wide text-ink">{a.lineId}</td>
                    <td className="py-1.5 pr-2 text-ink">{a.issue.desc}</td>
                    <td className="py-1.5 pr-2 text-ink-2">{a.owner}</td>
                    <td className="py-1.5 text-right text-crit-text tnum">+{diffDays(a.due, range.end)} d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-[12px] text-ok-text">No overdue corrective actions.</p>
          )}
        </Card>
        <Card title="Repeat defects & supplier quality" subtitle="Failed CA effectiveness checks · supplier-attributed defects">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="mb-1.5 text-[10.5px] uppercase tracking-wider text-ink-3">Repeat defects ({qm.repeats.length})</div>
              <ul className="space-y-1.5 text-[11.5px]">
                {qm.repeats.slice(0, 6).map((r) => (
                  <li key={r.code} className="flex justify-between gap-2">
                    <span className="truncate text-ink-2"><span className="font-display text-ink">{r.lineId}</span> {r.desc}</span>
                    <span className="shrink-0 text-warn tnum">{fmtInt(r.postOcc)}×</span>
                  </li>
                ))}
                {!qm.repeats.length && <li className="text-ok-text">None detected</li>}
              </ul>
            </div>
            <div>
              <div className="mb-1.5 text-[10.5px] uppercase tracking-wider text-ink-3">Suppliers ({fmtPct(supplier.share)} of occ.)</div>
              <ul className="space-y-1.5 text-[11.5px]">
                {supplier.rows.map((s) => (
                  <li key={s.supplier}>
                    <div className="flex justify-between"><span className="text-ink-2">{s.supplier}</span><span className="text-ink tnum">{fmtInt(s.occurrences)}</span></div>
                    <div className="mt-0.5 h-1 rounded-full bg-white/5"><div className="h-full rounded-full" style={{ width: `${(s.occurrences / supplier.rows[0].occurrences) * 100}%`, background: CHART.s2 }} /></div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}

const rel = (a, b) => (b ? { v: ((a - b) / b) * 100, txt: `${Math.abs(((a - b) / b) * 100).toFixed(1)}%` } : null)
const pp = (a, b) => (b != null ? { v: a - b, txt: `${fmt2(Math.abs(a - b))} pp` } : null)

function PlantTile({ t }) {
  const d = t.d
  let tone = 'text-ink-3'
  let Icon = Minus
  if (d && Math.abs(d.v) > 1e-9) {
    Icon = d.v > 0 ? ArrowUpRight : ArrowDownRight
    tone = t.better === 'neutral' ? 'text-ink-2' : (t.better === 'lower' ? d.v < 0 : d.v > 0) ? 'text-ok-text' : 'text-crit-text'
  }
  const valueTone = t.tone === 'crit' ? 'text-crit-text' : t.tone === 'ok' ? 'text-ok-text' : t.bad ? 'text-crit-text' : 'text-white'
  return (
    <div className="panel p-4">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-ink-2">
        <span className="grid h-6 w-6 place-items-center rounded-md bg-brand/12 text-brand-2 ring-1 ring-brand/25"><t.icon size={13} /></span>
        {t.label}
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5">
        <span className={`font-display text-[28px] leading-none ${valueTone}`}>{t.value}</span>
        {t.unit && <span className="text-[11px] text-ink-3">{t.unit}</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px]">
        {d !== undefined && (d ? (
          <span className={`flex items-center gap-0.5 font-medium ${tone}`}><Icon size={13} />{d.txt}<span className="font-normal text-ink-3">vs prior</span></span>
        ) : (
          <span className="text-ink-3">no prior period</span>
        ))}
      </div>
      {t.sub && <div className="mt-0.5 text-[11px] text-ink-3">{t.sub}</div>}
    </div>
  )
}

