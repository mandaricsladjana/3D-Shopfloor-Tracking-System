import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { Trophy, TrendingDown, Euro, Gauge, Siren, ArrowUpDown, Check, X, BarChart3 } from 'lucide-react'
import { DATA } from '../data/store'
import { buildComparison, plantInsights } from '../data/insights'
import { STATUS_META } from '../data/metrics'
import { fpyTarget, lineCode } from '../data/config'
import { fmtInt, fmtPct, fmtPpm, fmtEur, fmtEur2, fmtCompact, fmt2 } from '../utils/format'
import { Card, ChartTooltip, Legend, SectionTitle, CHART, rangeLabel } from './ui'
import { StatusPill } from './LineInformationCard'
import ManagementInsights from './ManagementInsights'

const axisProps = { stroke: CHART.axis, tick: CHART.tick, tickLine: false }
const short = (l) => `L${String(l.no).padStart(2, '0')}`
const TargetTick = ({ cx, cy }) => (cx == null ? null : <line x1={cx - 15} x2={cx + 15} y1={cy} y2={cy} stroke={CHART.target} strokeWidth={2.5} strokeLinecap="round" />)

export default function ProductionComparison({ range, onOpenLine }) {
  const cmp = useMemo(() => buildComparison(DATA, range), [range])
  const insights = useMemo(() => plantInsights(DATA, range, cmp), [range, cmp])
  const chartData = cmp.rows.map((r) => ({
    lineId: r.line.id,
    name: short(r.line),
    full: `${lineCode(r.line)} · ${r.line.name}`,
    status: r.status.level,
    ppm: r.kpis.ppm,
    ppmTarget: r.line.targets.ppm,
    fpy: r.kpis.fpy,
    fpyTarget: fpyTarget(r.line),
    scrapCost: r.kpis.scrapCost,
    reworkCost: r.kpis.reworkCost,
    externalCost: r.kpis.externalCost,
    copq: r.kpis.copq,
    achievement: r.achievement,
  }))
  const open = (d) => {
    const id = d?.payload?.lineId ?? d?.lineId
    if (id) onOpenLine(id)
  }
  const fpyMin = Math.floor(Math.min(...chartData.map((d) => Math.min(d.fpy, d.fpyTarget))) - 0.5)

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 p-6 fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-caps">Management overview</div>
          <h1 className="font-display text-[26px] text-white">Production line comparison</h1>
          <p className="text-[12.5px] text-ink-3">{rangeLabel(range)} · all 10 lines benchmarked against their own quality targets · click any bar or row to drill down</p>
        </div>
      </div>

      {/* Highlights */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        <Highlight icon={Trophy} tone="#53c556" label="Best-performing line" row={cmp.best} value={`index ${fmt2(cmp.best.perfIndex)}`} note={`${cmp.best.targetsMet}/5 targets met`} onOpen={onOpenLine} />
        <Highlight icon={TrendingDown} tone="#eb6263" label="Worst-performing line" row={cmp.worst} value={`index ${fmt2(cmp.worst.perfIndex)}`} note={`${cmp.worst.targetsMet}/5 targets met`} onOpen={onOpenLine} />
        <Highlight icon={Euro} tone="#e76624" label="Highest COPQ" row={cmp.highestCopq} value={fmtEur(cmp.highestCopq.kpis.copq)} note={`${fmtEur2(cmp.highestCopq.kpis.copqPerUnit)} per unit · ${fmtPct((cmp.highestCopq.kpis.copq / cmp.rows.reduce((a, r) => a + r.kpis.copq, 0)) * 100)} of plant`} onOpen={onOpenLine} />
        <Highlight icon={Gauge} tone="#a78bfa" label="Highest defect rate" row={cmp.highestPpm} value={`${fmtPpm(cmp.highestPpm.kpis.ppm)} PPM`} note={`target ${fmtPpm(cmp.highestPpm.line.targets.ppm)}`} onOpen={onOpenLine} />
        <Highlight icon={Siren} tone="#eb6263" label="Needs immediate attention" row={cmp.attention} value={`score ${fmt2(cmp.attention.attention)}`} note={cmp.attention.reasons.slice(0, 2).join(' · ') || 'no active triggers'} onOpen={onOpenLine} pulse />
      </div>
      <p className="-mt-2 text-[11px] text-ink-3">
        Performance index = mean of actual ÷ target for defect rate, scrap rate, rework rate and COPQ per unit (1.00 = exactly on target; lower is better). Attention score weights target overruns, deterioration vs. prior period, overdue actions, complaints and repeat defects.
      </p>

      <SectionTitle icon={BarChart3}>Quality KPI comparison</SectionTitle>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Card title="Defect rate vs target" subtitle="PPM per line · bar colour = line status · tick = line target">
          <Legend items={[{ label: STATUS_META.green.label, color: STATUS_META.green.color }, { label: STATUS_META.yellow.label, color: STATUS_META.yellow.color }, { label: STATUS_META.red.label, color: STATUS_META.red.color }, { label: 'Target', color: CHART.target, line: true }]} />
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={chartData} margin={{ top: 14, right: 8, bottom: 0, left: -4 }}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="name" {...axisProps} />
              <YAxis {...axisProps} axisLine={false} tickFormatter={fmtCompact} width={48} />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<ChartTooltip labelFormatter={(l, p) => p.full} rows={(p) => [
                { name: 'Defect rate', value: `${fmtPpm(p.ppm)} PPM`, color: STATUS_META[p.status].color },
                { name: 'Target', value: `${fmtPpm(p.ppmTarget)} PPM` },
                { name: 'Status', value: STATUS_META[p.status].label },
              ]} />} />
              <Bar dataKey="ppm" radius={[4, 4, 0, 0]} maxBarSize={34} onClick={open} className="cursor-pointer">
                {chartData.map((d) => <Cell key={d.lineId} fill={STATUS_META[d.status].color} fillOpacity={0.85} />)}
              </Bar>
              <Scatter dataKey="ppmTarget" shape={<TargetTick />} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
        <Card title="First pass yield vs target" subtitle="FPY % per line · tick = line target">
          <Legend items={[{ label: 'FPY', color: CHART.s3 }, { label: 'Target', color: CHART.target, line: true }]} />
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={chartData} margin={{ top: 14, right: 8, bottom: 0, left: -4 }}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="name" {...axisProps} />
              <YAxis {...axisProps} axisLine={false} domain={[fpyMin, 100]} tickFormatter={(v) => `${v}%`} width={48} allowDataOverflow />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<ChartTooltip labelFormatter={(l, p) => p.full} rows={(p) => [
                { name: 'FPY', value: fmtPct(p.fpy, 2), color: CHART.s3 },
                { name: 'Target', value: fmtPct(p.fpyTarget, 2) },
                { name: 'Gap', value: `${p.fpy >= p.fpyTarget ? '+' : ''}${fmt2(p.fpy - p.fpyTarget)} pp` },
              ]} />} />
              <Bar dataKey="fpy" radius={[4, 4, 0, 0]} maxBarSize={34} onClick={open} className="cursor-pointer">
                {chartData.map((d) => <Cell key={d.lineId} fill={CHART.s3} fillOpacity={d.fpy >= d.fpyTarget ? 0.9 : 0.45} />)}
              </Bar>
              <Scatter dataKey="fpyTarget" shape={<TargetTick />} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
          <p className="text-[11px] text-ink-3">Faded bars are below their FPY target.</p>
        </Card>
        <Card title="Cost of poor quality by line" subtitle="COPQ = scrap cost + rework cost + external failure cost">
          <Legend items={[{ label: 'Scrap cost', color: CHART.s2 }, { label: 'Rework cost', color: CHART.s1 }, { label: 'External (complaints)', color: CHART.s3 }]} />
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chartData} margin={{ top: 14, right: 8, bottom: 0, left: -4 }}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="name" {...axisProps} />
              <YAxis {...axisProps} axisLine={false} tickFormatter={(v) => fmtEur(v)} width={56} />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<ChartTooltip labelFormatter={(l, p) => p.full} rows={(p) => [
                { name: 'Scrap cost', value: fmtEur(p.scrapCost), color: CHART.s2 },
                { name: 'Rework cost', value: fmtEur(p.reworkCost), color: CHART.s1 },
                { name: 'External cost', value: fmtEur(p.externalCost), color: CHART.s3 },
                { name: 'Total COPQ', value: fmtEur(p.copq) },
              ]} />} />
              <Bar dataKey="scrapCost" stackId="c" fill={CHART.s2} maxBarSize={34} onClick={open} className="cursor-pointer" stroke="#121216" strokeWidth={1} />
              <Bar dataKey="reworkCost" stackId="c" fill={CHART.s1} maxBarSize={34} onClick={open} className="cursor-pointer" stroke="#121216" strokeWidth={1} />
              <Bar dataKey="externalCost" stackId="c" fill={CHART.s3} radius={[4, 4, 0, 0]} maxBarSize={34} onClick={open} className="cursor-pointer" stroke="#121216" strokeWidth={1} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <TargetMatrix rows={cmp.rows} onOpen={onOpenLine} />
      </div>

      <ManagementInsights insights={insights} onOpenLine={onOpenLine} title="Key comparison insights" columns={2} />

      <ComparisonTable rows={cmp.rows} onOpen={onOpenLine} best={cmp.best.line.id} worst={cmp.worst.line.id} />
    </div>
  )
}

function Highlight({ icon: Icon, tone, label, row, value, note, onOpen, pulse }) {
  return (
    <button onClick={() => onOpen(row.line.id)} className="panel group flex flex-col items-start p-3.5 text-left transition hover:border-brand/50">
      <div className="flex w-full items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-wider text-ink-3">
          <Icon size={14} style={{ color: tone }} className={pulse ? 'pulse-soft' : ''} /> {label}
        </span>
        <StatusPill level={row.status.level} />
      </div>
      <div className="mt-2 font-display text-[20px] leading-tight text-white">
        {lineCode(row.line)} <span className="text-ink-2">· {row.line.name}</span>
      </div>
      <div className="mt-0.5 text-[13px] font-medium tnum" style={{ color: tone }}>{value}</div>
      <div className="mt-0.5 line-clamp-2 text-[11px] text-ink-3">{note}</div>
    </button>
  )
}

function TargetMatrix({ rows, onOpen }) {
  const cols = ['ppm', 'fpy', 'scrapRate', 'reworkRate', 'copqPerUnit']
  const labels = { ppm: 'PPM', fpy: 'FPY', scrapRate: 'Scrap', reworkRate: 'Rework', copqPerUnit: 'COPQ/u' }
  const sorted = [...rows].sort((a, b) => b.achievement - a.achievement || a.perfIndex - b.perfIndex)
  return (
    <Card title="Quality target achievement" subtitle="Targets met per line (5 targets) · sorted by achievement">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-[10.5px] uppercase tracking-wider text-ink-3">
            <th className="pb-2 text-left font-normal">Line</th>
            {cols.map((c) => <th key={c} className="pb-2 font-normal">{labels[c]}</th>)}
            <th className="pb-2 text-right font-normal">Achievement</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.line.id} onClick={() => onOpen(r.line.id)} className="cursor-pointer hover:bg-white/[0.03]">
              <td className="py-[3px] pr-2 text-ink">
                <span className="font-display tracking-wide">{short(r.line)}</span> <span className="text-ink-3">{r.line.name}</span>
              </td>
              {cols.map((c) => {
                const ch = r.checks.find((x) => x.key === c)
                return (
                  <td key={c} className="px-1 py-[3px] text-center">
                    <span className={`inline-grid h-5 w-full max-w-[52px] place-items-center rounded ${ch.met ? 'bg-ok/15 text-ok-text' : 'bg-crit/15 text-crit-text'}`} title={`${ch.label}: ${ch.met ? 'met' : 'missed'}`}>
                      {ch.met ? <Check size={13} /> : <X size={13} />}
                    </span>
                  </td>
                )
              })}
              <td className="py-[3px] pl-2">
                <div className="flex items-center justify-end gap-2">
                  <span className="h-1.5 w-16 rounded-full bg-white/5">
                    <span className="block h-full rounded-full" style={{ width: `${r.achievement}%`, background: r.achievement >= 80 ? CHART.ok : r.achievement >= 40 ? CHART.warn : CHART.crit }} />
                  </span>
                  <span className="w-9 text-right text-ink tnum">{r.achievement.toFixed(0)}%</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

const COLS = [
  { key: 'line', label: 'Line', get: (r) => r.line.no, align: 'left' },
  { key: 'status', label: 'Status', get: (r) => r.status.worst },
  { key: 'produced', label: 'Produced', get: (r) => r.kpis.produced, fmt: fmtInt },
  { key: 'defective', label: 'Defective', get: (r) => r.kpis.defective, fmt: fmtInt },
  { key: 'ppm', label: 'PPM', get: (r) => r.kpis.ppm, fmt: fmtPpm },
  { key: 'fpy', label: 'FPY', get: (r) => r.kpis.fpy, fmt: (v) => fmtPct(v, 2) },
  { key: 'scrapRate', label: 'Scrap %', get: (r) => r.kpis.scrapRate, fmt: (v) => fmtPct(v, 2) },
  { key: 'reworkRate', label: 'Rework %', get: (r) => r.kpis.reworkRate, fmt: (v) => fmtPct(v, 2) },
  { key: 'scrapCost', label: 'Scrap €', get: (r) => r.kpis.scrapCost, fmt: fmtEur },
  { key: 'reworkCost', label: 'Rework €', get: (r) => r.kpis.reworkCost, fmt: fmtEur },
  { key: 'copq', label: 'COPQ', get: (r) => r.kpis.copq, fmt: fmtEur },
  { key: 'complaints', label: 'Compl.', get: (r) => r.kpis.complaints, fmt: fmtInt },
  { key: 'openCA', label: 'Open CA', get: (r) => r.qm.openCAs.length, fmt: fmtInt },
  { key: 'overdue', label: 'Overdue', get: (r) => r.qm.overdue.length, fmt: fmtInt },
  { key: 'trend', label: 'PPM Δ', get: (r) => r.trend ?? 0, fmt: (v, r) => (r.trend === null ? '—' : `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)}%`) },
  { key: 'perf', label: 'Index', get: (r) => r.perfIndex, fmt: (v) => fmt2(v) },
]

function ComparisonTable({ rows, onOpen, best, worst }) {
  const [sort, setSort] = useState({ key: 'line', dir: 1 })
  const col = COLS.find((c) => c.key === sort.key)
  const sorted = [...rows].sort((a, b) => (col.get(a) - col.get(b)) * sort.dir)
  const totals = rows.reduce(
    (t, r) => ({ produced: t.produced + r.kpis.produced, defective: t.defective + r.kpis.defective, scrap: t.scrap + r.kpis.scrap, rework: t.rework + r.kpis.rework, scrapCost: t.scrapCost + r.kpis.scrapCost, reworkCost: t.reworkCost + r.kpis.reworkCost, copq: t.copq + r.kpis.copq, complaints: t.complaints + r.kpis.complaints, openCA: t.openCA + r.qm.openCAs.length, overdue: t.overdue + r.qm.overdue.length }),
    { produced: 0, defective: 0, scrap: 0, rework: 0, scrapCost: 0, reworkCost: 0, copq: 0, complaints: 0, openCA: 0, overdue: 0 },
  )
  return (
    <Card title="Line performance table" subtitle="Click a column to sort · click a row to open the line dashboard">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] text-[12px]">
          <thead>
            <tr className="border-b border-edge text-[10.5px] uppercase tracking-wider text-ink-3">
              {COLS.map((c) => (
                <th key={c.key} className={`pb-2 font-normal ${c.align === 'left' ? 'text-left' : 'text-right'}`}>
                  <button onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? -s.dir : c.key === 'line' ? 1 : -1 }))} className={`inline-flex items-center gap-1 hover:text-ink ${sort.key === c.key ? 'text-brand-2' : ''}`}>
                    {c.label}
                    <ArrowUpDown size={11} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.line.id} onClick={() => onOpen(r.line.id)} className="cursor-pointer border-b border-white/[0.04] hover:bg-brand/[0.06]">
                {COLS.map((c) => {
                  if (c.key === 'line')
                    return (
                      <td key={c.key} className="py-2 text-left">
                        <span className="font-display tracking-wide text-ink">{short(r.line)}</span> <span className="text-ink-2">{r.line.name}</span>
                        {r.line.id === best && <span className="ml-1.5 rounded bg-ok/15 px-1 text-[10px] text-ok-text">BEST</span>}
                        {r.line.id === worst && <span className="ml-1.5 rounded bg-crit/15 px-1 text-[10px] text-crit-text">WORST</span>}
                      </td>
                    )
                  if (c.key === 'status') return <td key={c.key} className="py-2 text-right"><StatusPill level={r.status.level} /></td>
                  const v = c.get(r)
                  const warn = (c.key === 'ppm' && r.kpis.ppm > r.line.targets.ppm) || (c.key === 'fpy' && r.kpis.fpy < fpyTarget(r.line)) || (c.key === 'scrapRate' && r.kpis.scrapRate > r.line.targets.scrapRate) || (c.key === 'reworkRate' && r.kpis.reworkRate > r.line.targets.reworkRate) || (c.key === 'overdue' && v > 0) || (c.key === 'trend' && v > 0.05)
                  return (
                    <td key={c.key} className={`py-2 text-right tnum ${warn ? 'text-crit-text' : 'text-ink-2'}`}>
                      {c.fmt(v, r)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-ink">
              <td className="pt-2 font-display tracking-wide">PLANT</td>
              <td />
              <td className="pt-2 text-right tnum">{fmtInt(totals.produced)}</td>
              <td className="pt-2 text-right tnum">{fmtInt(totals.defective)}</td>
              <td className="pt-2 text-right tnum">{fmtPpm((totals.defective / totals.produced) * 1e6)}</td>
              <td className="pt-2 text-right tnum">{fmtPct(100 - (totals.defective / totals.produced) * 100, 2)}</td>
              <td className="pt-2 text-right tnum">{fmtPct((totals.scrap / totals.produced) * 100, 2)}</td>
              <td className="pt-2 text-right tnum">{fmtPct((totals.rework / totals.produced) * 100, 2)}</td>
              <td className="pt-2 text-right tnum">{fmtEur(totals.scrapCost)}</td>
              <td className="pt-2 text-right tnum">{fmtEur(totals.reworkCost)}</td>
              <td className="pt-2 text-right tnum">{fmtEur(totals.copq)}</td>
              <td className="pt-2 text-right tnum">{totals.complaints}</td>
              <td className="pt-2 text-right tnum">{totals.openCA}</td>
              <td className="pt-2 text-right tnum">{totals.overdue}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  )
}
