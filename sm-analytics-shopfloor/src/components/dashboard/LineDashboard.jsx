import { useMemo } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Gauge, ShieldCheck, Activity } from 'lucide-react'
import QualityKPICards from './QualityKPICards'
import { TrendCharts, CategoryChart, ScrapReworkChart, ShiftChart, WorkstationChart, TargetTable } from './DefectAnalysis'
import QualityManagementPanel from './QualityManagementPanel'
import { StatusPill } from '../LineInformationCard'
import { SectionTitle, rangeLabel } from '../ui'
import { LINES, lineCode } from '../../data/config'
import { timeSeries, STATUS_META } from '../../data/metrics'
import { fmtPct } from '../../utils/format'

export default function LineDashboard({ summary, range, onBack, onSelectLine }) {
  const { line, recs, complaints, kpis, prevKpis, status } = summary
  const series = useMemo(() => timeSeries(recs, complaints, 'day'), [recs, complaints])
  const idx = LINES.findIndex((l) => l.id === line.id)
  const prev = LINES[(idx + LINES.length - 1) % LINES.length]
  const next = LINES[(idx + 1) % LINES.length]
  const meta = STATUS_META[status.level]

  return (
    <div className="fade-up space-y-5 p-5">
      {/* Header */}
      <div className="panel relative overflow-hidden p-4">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl" style={{ background: `${meta.color}22` }} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button onClick={onBack} className="mb-2 flex items-center gap-1.5 text-[11.5px] tracking-wider text-ink-3 transition hover:text-brand-2">
              <ArrowLeft size={13} /> BACK TO SHOPFLOOR
            </button>
            <div className="flex items-center gap-3">
              <span className="font-display text-[13px] tracking-[0.2em] text-brand-2">{lineCode(line)}</span>
              <StatusPill level={status.level} size="md" long />
            </div>
            <h1 className="mt-0.5 font-display text-[28px] leading-tight text-white">{line.name}</h1>
            <p className="text-[12.5px] text-ink-2">
              {line.product} · {line.workstations.length} workstations · 3-shift operation
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-3">{rangeLabel(range)}{prevKpis ? ' · deltas vs. previous period of equal length' : ''}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-1">
              <button onClick={() => onSelectLine(prev.id)} className="flex items-center gap-1 rounded-lg border border-edge px-2 py-1 text-[11.5px] text-ink-2 transition hover:border-brand/50 hover:text-white">
                <ChevronLeft size={14} /> L{String(prev.no).padStart(2, '0')}
              </button>
              <button onClick={() => onSelectLine(next.id)} className="flex items-center gap-1 rounded-lg border border-edge px-2 py-1 text-[11.5px] text-ink-2 transition hover:border-brand/50 hover:text-white">
                L{String(next.no).padStart(2, '0')} <ChevronRight size={14} />
              </button>
            </div>
            <div className="max-w-[300px] rounded-lg border border-white/5 bg-black/30 px-3 py-2 text-right text-[11.5px] leading-snug">
              <div className="text-ink-3">Status driver</div>
              <div style={{ color: meta.text }}>
                {status.level === 'green'
                  ? 'Defect and scrap rates within target'
                  : `${status.driver === 'defect rate' ? 'Defect rate' : 'Scrap rate'} at ${fmtPct((status.driver === 'defect rate' ? status.ppmRatio : status.scrapRatio) * 100, 0)} of target`}
              </div>
            </div>
          </div>
        </div>
      </div>

      <section>
        <SectionTitle icon={Gauge} note="Click ⓘ for each KPI definition">Key quality indicators</SectionTitle>
        <QualityKPICards kpis={kpis} prevKpis={prevKpis} line={line} series={series} />
      </section>

      <section className="space-y-3">
        <SectionTitle icon={Activity}>Quality performance analysis</SectionTitle>
        <TrendCharts key={range.preset + range.start} recs={recs} complaints={complaints} line={line} range={range} />
        <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
          <CategoryChart recs={recs} />
          <ScrapReworkChart recs={recs} />
          <WorkstationChart recs={recs} line={line} />
          <ShiftChart recs={recs} line={line} />
        </div>
        <TargetTable kpis={kpis} line={line} />
      </section>

      <section>
        <SectionTitle icon={ShieldCheck} note="Corrective actions, 8D, repeats & suppliers">Quality management</SectionTitle>
        <QualityManagementPanel summary={summary} range={range} />
      </section>
    </div>
  )
}
