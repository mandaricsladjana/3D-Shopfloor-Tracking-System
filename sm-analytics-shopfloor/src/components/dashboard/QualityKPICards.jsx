import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, Minus, Boxes, Bug, Gauge, Trash2, Wrench, BadgeCheck, Euro, MessageSquareWarning } from 'lucide-react'
import { fpyTarget } from '../../data/config'
import { fmtInt, fmtPct, fmtPpm, fmtEur, fmtEur2, fmt2 } from '../../utils/format'
import { Hint } from '../ui'

// Builds the 8 headline KPI definitions for a line (or the whole plant when line is null).
export function kpiDefs(k, prev, line) {
  const t = line?.targets
  return [
    {
      key: 'produced', label: 'Production volume', icon: Boxes, value: fmtInt(k.produced), unit: 'units',
      sub: `${fmtInt(k.passed)} passed first time`, delta: rel(k.produced, prev?.produced), better: 'neutral',
      help: 'Total units produced and inspected in the selected period.',
    },
    {
      key: 'defective', label: 'Total defects', icon: Bug, value: fmtInt(k.defective), unit: 'defective units',
      sub: `${fmtInt(k.occurrences)} defect occurrences · DPU ${k.dpu.toFixed(4)}`, delta: rel(k.defective, prev?.defective), better: 'lower',
      help: 'Defective units = units failing first inspection. Occurrences count every individual defect (one unit can carry several). DPU = occurrences ÷ units.',
    },
    {
      key: 'ppm', label: 'Defect rate', icon: Gauge, value: fmtPpm(k.ppm), unit: 'PPM',
      target: t && `${fmtPpm(t.ppm)} PPM`, bad: t && k.ppm > t.ppm, delta: rel(k.ppm, prev?.ppm), better: 'lower',
      help: 'Defective units ÷ produced units × 1,000,000.',
    },
    {
      key: 'scrapRate', label: 'Scrap rate', icon: Trash2, value: fmtPct(k.scrapRate, 2),
      sub: `${fmtInt(k.scrap)} units · ${fmtEur(k.scrapCost)}`, target: t && fmtPct(t.scrapRate, 2), bad: t && k.scrapRate > t.scrapRate,
      delta: pp(k.scrapRate, prev?.scrapRate), better: 'lower', help: 'Scrapped units ÷ produced units × 100.',
    },
    {
      key: 'reworkRate', label: 'Rework rate', icon: Wrench, value: fmtPct(k.reworkRate, 2),
      sub: `${fmtInt(k.rework)} units · ${fmtEur(k.reworkCost)}`, target: t && fmtPct(t.reworkRate, 2), bad: t && k.reworkRate > t.reworkRate,
      delta: pp(k.reworkRate, prev?.reworkRate), better: 'lower', help: 'Reworked units ÷ produced units × 100. Every defective unit is either scrapped or reworked.',
    },
    {
      key: 'fpy', label: 'First pass yield', icon: BadgeCheck, value: fmtPct(k.fpy, 2),
      sub: `${fmtInt(k.passed)} of ${fmtInt(k.produced)} units`, target: line && fmtPct(fpyTarget(line), 2), bad: line && k.fpy < fpyTarget(line),
      delta: pp(k.fpy, prev?.fpy), better: 'higher', help: 'Units passing first inspection ÷ units inspected × 100.',
    },
    {
      key: 'copq', label: 'Cost of poor quality', icon: Euro, value: fmtEur(k.copq),
      sub: `Scrap ${fmtEur(k.scrapCost)} · Rework ${fmtEur(k.reworkCost)} · External ${fmtEur(k.externalCost)}`,
      target: t && `${fmtEur2(t.copqPerUnit)}/unit`, bad: t && k.copqPerUnit > t.copqPerUnit, extra: `${fmtEur2(k.copqPerUnit)} per unit`,
      delta: rel(k.copq, prev?.copq), better: 'lower', help: 'COPQ = scrap cost + rework cost + external failure cost (customer complaint sorting, replacement & handling).',
    },
    {
      key: 'complaints', label: 'Customer complaints', icon: MessageSquareWarning, value: fmtInt(k.complaints), unit: k.complaints === 1 ? 'complaint' : 'complaints',
      sub: `${fmtInt(k.complaintQty)} parts · ${fmtPpm(k.customerPpm)} customer PPM · ${fmtEur(k.externalCost)}`,
      delta: abs(k.complaints, prev?.complaints), better: 'lower', help: 'External failures reported by customers. Customer PPM = complained parts ÷ produced units × 1,000,000.',
    },
  ]
}

const rel = (a, b) => (b ? { v: ((a - b) / b) * 100, txt: `${Math.abs(((a - b) / b) * 100).toFixed(1)}%` } : null)
const pp = (a, b) => (b !== undefined && b !== null ? { v: a - b, txt: `${fmt2(Math.abs(a - b))} pp` } : null)
const abs = (a, b) => (b !== undefined && b !== null ? { v: a - b, txt: `${Math.abs(a - b)}` } : null)

export default function QualityKPICards({ kpis, prevKpis, line, series, compact = false }) {
  const defs = kpiDefs(kpis, prevKpis, line)
  return (
    <div className={`grid gap-3 ${compact ? 'grid-cols-2 xl:grid-cols-4' : 'grid-cols-2 xl:grid-cols-4'}`}>
      {defs.map((d, i) => (
        <KpiCard key={d.key} d={d} series={series} primary={i < 4} />
      ))}
    </div>
  )
}

function KpiCard({ d, series }) {
  const Icon = d.icon
  const delta = d.delta
  let tone = 'text-ink-3'
  let DIcon = Minus
  if (delta && Math.abs(delta.v) > 1e-9) {
    DIcon = delta.v > 0 ? ArrowUpRight : ArrowDownRight
    if (d.better !== 'neutral') {
      const good = d.better === 'lower' ? delta.v < 0 : delta.v > 0
      tone = good ? 'text-ok-text' : 'text-crit-text'
    } else tone = 'text-ink-2'
  }
  const spark = series?.map((p) => ({ v: p[d.key] ?? 0 }))
  return (
    <div className="panel group relative overflow-hidden p-3.5 pb-10 transition hover:border-edge-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-ink-2">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-brand/12 text-brand-2 ring-1 ring-brand/25">
            <Icon size={13} />
          </span>
          {d.label}
        </div>
        <Hint>{d.help}</Hint>
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5">
        <span className="font-display text-[26px] leading-none text-white">{d.value}</span>
        {d.unit && <span className="text-[11px] text-ink-3">{d.unit}</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
        {delta ? (
          <span className={`flex items-center gap-0.5 font-medium ${tone}`}>
            <DIcon size={13} />
            {delta.txt}
            <span className="font-normal text-ink-3">vs prior</span>
          </span>
        ) : (
          <span className="text-ink-3">no prior period</span>
        )}
        {d.target && (
          <span className={`rounded px-1.5 py-px ${d.bad ? 'bg-crit/15 text-crit-text' : 'bg-ok/15 text-ok-text'}`}>
            {d.bad ? '✕' : '✓'} target {d.target}
          </span>
        )}
      </div>
      <div className="mt-1 truncate text-[11px] text-ink-3" title={d.sub}>
        {d.extra ? `${d.extra} · ` : ''}
        {d.sub}
      </div>
      {spark && spark.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-9 opacity-60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={`sp-${d.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9887ef" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#9887ef" stopOpacity={0} />
                </linearGradient>
              </defs>
              <YAxis hide domain={['dataMin', 'dataMax']} />
              <Area type="monotone" dataKey="v" stroke="#9887ef" strokeWidth={1.2} fill={`url(#sp-${d.key})`} isAnimationActive={false} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
