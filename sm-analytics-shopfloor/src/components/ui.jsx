import { CalendarDays, Info } from 'lucide-react'
import { PRESETS, presetRange, rangeDays } from '../data/metrics'
import { DATA } from '../data/store'
import { fmtDayYear } from '../data/dates'

export function Card({ title, subtitle, right, children, className = '', bodyClass = '' }) {
  return (
    <section className={`panel flex min-w-0 flex-col ${className}`}>
      {(title || right) && (
        <header className="flex items-start justify-between gap-3 px-4 pt-3.5">
          <div className="min-w-0">
            <h3 className="font-display text-[13px] font-semibold uppercase tracking-[0.08em] text-ink">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[11.5px] text-ink-3">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      <div className={`min-w-0 flex-1 px-4 pb-4 pt-3 ${bodyClass}`}>{children}</div>
    </section>
  )
}

export function SectionTitle({ icon: Icon, children, note }) {
  return (
    <div className="mb-3 mt-1 flex items-end justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-[15px] uppercase tracking-[0.14em] text-ink">
        {Icon && <Icon size={16} className="text-brand-2" />}
        {children}
      </h2>
      {note && <span className="text-[11.5px] text-ink-3">{note}</span>}
    </div>
  )
}

export function Segmented({ options, value, onChange, size = 'sm' }) {
  return (
    <div className="inline-flex rounded-lg border border-edge bg-black/30 p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-md font-display tracking-wide transition-colors ${size === 'sm' ? 'px-2.5 py-1 text-[11.5px]' : 'px-3 py-1.5 text-xs'} ${
            value === o.id ? 'bg-brand text-white shadow-[0_0_14px_-2px_rgba(139,92,246,.7)]' : 'text-ink-2 hover:bg-white/5 hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function DateRangeFilter({ range, onChange }) {
  const setCustom = (key, v) => {
    if (!v) return
    const next = { ...range, preset: 'custom', [key]: v }
    if (next.start > next.end) return
    onChange(next)
  }
  return (
    <div className="flex items-center gap-2">
      <Segmented options={PRESETS} value={range.preset} onChange={(id) => onChange(presetRange(id))} />
      <div className="flex items-center gap-1.5 rounded-lg border border-edge bg-black/30 px-2 py-1 text-[11.5px] text-ink-2">
        <CalendarDays size={13} className="text-ink-3" />
        <input type="date" aria-label="Start date" className="w-[104px] bg-transparent tnum outline-none" min={DATA.start} max={range.end} value={range.start} onChange={(e) => setCustom('start', e.target.value)} />
        <span className="text-ink-3">→</span>
        <input type="date" aria-label="End date" className="w-[104px] bg-transparent tnum outline-none" min={range.start} max={DATA.end} value={range.end} onChange={(e) => setCustom('end', e.target.value)} />
      </div>
    </div>
  )
}

export const rangeLabel = (r) => `${fmtDayYear(r.start)} – ${fmtDayYear(r.end)} · ${rangeDays(r)} days`

// Recharts tooltip, dark industrial style
export function ChartTooltip({ active, payload, label, labelFormatter, rows }) {
  if (!active || !payload?.length) return null
  const items = rows ? rows(payload[0].payload) : payload.map((p) => ({ name: p.name, value: p.value, color: p.color || p.fill }))
  return (
    <div className="glass min-w-[170px] rounded-lg px-3 py-2 text-[12px] shadow-xl">
      <div className="mb-1 font-display text-[11.5px] tracking-wide text-ink">{labelFormatter ? labelFormatter(label, payload[0].payload) : label}</div>
      {items.map((it, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-ink-2">
            {it.color && <span className="h-2 w-2 rounded-sm" style={{ background: it.color }} />}
            {it.name}
          </span>
          <span className="font-medium text-ink tnum">{it.value}</span>
        </div>
      ))}
    </div>
  )
}

export function Legend({ items }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-ink-2">
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-1.5">
          {it.line ? (
            <span className="h-0 w-4 border-t-2" style={{ borderColor: it.color, borderStyle: it.dashed ? 'dashed' : 'solid' }} />
          ) : (
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: it.color }} />
          )}
          {it.label}
        </span>
      ))}
    </div>
  )
}

export function Hint({ children }) {
  return (
    <span className="group relative inline-flex">
      <Info size={13} className="cursor-help text-ink-3 hover:text-ink-2" />
      <span className="pointer-events-none absolute right-0 top-5 z-50 w-64 rounded-lg border border-edge bg-panel-3 p-2.5 text-[11.5px] normal-case leading-snug tracking-normal text-ink-2 opacity-0 shadow-xl transition-opacity group-hover:opacity-100">
        {children}
      </span>
    </span>
  )
}

// Chart theme constants (dark surface). Series palette validated for CVD separation.
export const CHART = {
  grid: '#26262e',
  axis: '#3a3a44',
  tick: { fill: '#8b8b96', fontSize: 11 },
  s1: '#9887ef', // brand violet  – primary single series
  s2: '#e76624', // orange        – second series
  s3: '#00a888', // aqua          – third series
  target: '#d9d9e0',
  ok: '#0aac23',
  warn: '#fbb315',
  crit: '#dc3c3d',
}
