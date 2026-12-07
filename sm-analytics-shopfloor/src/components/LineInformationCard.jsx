import { Activity, AlertTriangle, CheckCircle2, XOctagon, MousePointerClick } from 'lucide-react'
import { STATUS_META } from '../data/metrics'
import { lineCode } from '../data/config'
import { fmtPpm, fmtPct, fmtEur, fmtInt } from '../utils/format'

export const STATUS_ICON = { green: CheckCircle2, yellow: AlertTriangle, red: XOctagon, none: Activity }

export function StatusPill({ level, size = 'sm', long = false }) {
  const meta = STATUS_META[level]
  const Icon = STATUS_ICON[level]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'}`}
      style={{ color: meta.text, borderColor: `${meta.color}55`, background: `${meta.color}14` }}
    >
      <Icon size={size === 'sm' ? 12 : 14} strokeWidth={2.2} />
      {long ? meta.label : meta.short}
    </span>
  )
}

// Floating hover card shown above a production line in the 3D scene.
export default function LineInformationCard({ summary, hint = 'Click to open the line quality dashboard' }) {
  const { line, kpis, status } = summary
  const meta = STATUS_META[status.level]
  return (
    <div className="glass fade-up w-[260px] rounded-xl p-3.5 shadow-2xl shadow-black/60" style={{ boxShadow: `0 0 0 1px ${meta.color}33, 0 18px 40px -12px rgba(0,0,0,.8)` }}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-display text-[11px] tracking-[0.18em] text-brand-2">{lineCode(line)}</div>
          <div className="font-display text-lg leading-tight text-white">{line.name}</div>
          <div className="text-[11px] text-ink-3">{line.product}</div>
        </div>
        <StatusPill level={status.level} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Metric label="Defect rate" value={`${fmtPpm(kpis.ppm)}`} unit="PPM" sub={`target ${fmtPpm(line.targets.ppm)}`} bad={kpis.ppm > line.targets.ppm} />
        <Metric label="First pass yield" value={fmtPct(kpis.fpy, 2)} sub={`${fmtInt(kpis.produced)} units`} />
        <Metric label="Scrap rate" value={fmtPct(kpis.scrapRate, 2)} sub={`target ${fmtPct(line.targets.scrapRate, 2)}`} bad={kpis.scrapRate > line.targets.scrapRate} />
        <Metric label="COPQ" value={fmtEur(kpis.copq)} sub={`${kpis.complaints} complaint${kpis.complaints === 1 ? '' : 's'}`} />
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/5 pt-2 text-[11px] text-ink-3">
        <MousePointerClick size={12} className="text-brand-2" /> {hint}
      </div>
    </div>
  )
}

function Metric({ label, value, unit, sub, bad }) {
  return (
    <div className="rounded-lg bg-white/[0.03] px-2.5 py-2">
      <div className="text-[10px] uppercase tracking-wider text-ink-3">{label}</div>
      <div className="font-display text-[17px] leading-tight text-white tnum">
        {value}
        {unit && <span className="ml-1 text-[10px] text-ink-3">{unit}</span>}
      </div>
      <div className={`text-[10.5px] ${bad ? 'text-crit-text' : 'text-ink-3'}`}>{sub}</div>
    </div>
  )
}
