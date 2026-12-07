import { useMemo, useState, useCallback, useEffect } from 'react'
import { Factory, BarChart3, LayoutDashboard, ArrowLeft, Hand, MousePointer2, Move3d } from 'lucide-react'
import FactoryScene from './components/scene/FactoryScene'
import LineDashboard from './components/dashboard/LineDashboard'
import ProductionComparison from './components/ProductionComparison'
import ManagementOverview from './components/ManagementOverview'
import { StatusPill } from './components/LineInformationCard'
import { DateRangeFilter, rangeLabel } from './components/ui'
import { DATA } from './data/store'
import { LINES, PLANT_NAME, lineCode, fpyTarget } from './data/config'
import { allLineSummaries, presetRange, computeKpis, selectRecords, selectComplaints, STATUS_META } from './data/metrics'
import { fmtInt, fmtPct, fmtPpm, fmtEur } from './utils/format'

const NAV = [
  { id: 'floor', label: 'Shopfloor', icon: Factory },
  { id: 'compare', label: 'Line Comparison', icon: BarChart3 },
  { id: 'overview', label: 'Management Overview', icon: LayoutDashboard },
]

export default function App() {
  const [view, setView] = useState('floor')
  const [selectedId, setSelectedId] = useState(null)
  const [hoveredId, setHoveredId] = useState(null)
  const [range, setRange] = useState(() => presetRange('30D'))

  const summaryList = useMemo(() => allLineSummaries(DATA, range), [range])
  const summaries = useMemo(() => Object.fromEntries(summaryList.map((s) => [s.line.id, s])), [summaryList])

  const openLine = useCallback((id) => {
    setSelectedId(id)
    setHoveredId(null)
    setView('line')
  }, [])
  const backToFloor = useCallback(() => {
    setSelectedId(null)
    setView('floor')
  }, [])
  const navigate = (id) => {
    if (id === 'floor') return backToFloor()
    setHoveredId(null)
    setView(id)
  }
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && view === 'line' && backToFloor()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, backToFloor])

  const sceneVisible = view === 'floor' || view === 'line'
  const navActive = view === 'line' ? 'floor' : view

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* ---------- Top bar ---------- */}
      <header className="relative z-40 flex h-14 shrink-0 items-center gap-5 border-b border-edge bg-[#0c0c0f]/95 px-5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand/15 ring-1 ring-brand/40">
            <svg viewBox="0 0 32 32" className="h-5 w-5">
              <path d="M8 22V12l8-4 8 4v10l-8 4z" fill="none" stroke="#a78bfa" strokeWidth="2.4" strokeLinejoin="round" />
              <path d="M8 12l8 4 8-4M16 16v10" fill="none" stroke="#a78bfa" strokeWidth="1.6" opacity=".7" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="font-display text-[13px] tracking-[0.2em] text-white">
              SM <span className="text-brand-2">ANALYTICS</span>
            </div>
            <div className="hidden whitespace-nowrap text-[10.5px] tracking-wide text-ink-3 xl:block">Quality Command Center · {PLANT_NAME}</div>
          </div>
        </div>
        <nav className="ml-4 flex items-center gap-1">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => navigate(n.id)}
              className={`relative flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 font-display text-[12.5px] tracking-wide transition-colors ${
                navActive === n.id ? 'bg-white/[0.06] text-white' : 'text-ink-2 hover:bg-white/[0.04] hover:text-ink'
              }`}
            >
              <n.icon size={15} className={navActive === n.id ? 'text-brand-2' : ''} />
              {n.label}
              {navActive === n.id && <span className="absolute inset-x-3 -bottom-[11px] h-[2px] rounded-full bg-brand shadow-[0_0_10px_rgba(139,92,246,.9)]" />}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <DateRangeFilter range={range} onChange={setRange} />
        </div>
      </header>

      {/* ---------- Main ---------- */}
      <main className="relative min-h-0 flex-1">
        {/* 3D factory: full screen on the shopfloor, left pane in line view */}
        <div
          className="absolute inset-y-0 left-0 transition-[width] duration-500 ease-out"
          style={{ width: view === 'line' ? '40%' : '100%', display: sceneVisible ? 'block' : 'none' }}
        >
          <FactoryScene
            summaries={summaries}
            hoveredId={hoveredId}
            selectedId={view === 'line' ? selectedId : null}
            onHover={setHoveredId}
            onSelect={openLine}
            paused={!sceneVisible}
          />
          {view === 'floor' && <ShopfloorOverlay summaryList={summaryList} range={range} hoveredId={hoveredId} onHover={setHoveredId} onOpen={openLine} onNav={navigate} />}
          {view === 'line' && (
            <button
              onClick={backToFloor}
              className="glass absolute left-4 top-4 z-30 flex items-center gap-2 rounded-lg px-3.5 py-2 font-display text-[12.5px] tracking-wider text-white transition hover:border-brand/60 hover:bg-brand/20"
            >
              <ArrowLeft size={15} /> BACK TO SHOPFLOOR
            </button>
          )}
        </div>

        {view === 'line' && selectedId && (
          <div className="absolute inset-y-0 right-0 w-[60%] overflow-y-auto border-l border-edge bg-base/95">
            <LineDashboard key={selectedId} summary={summaries[selectedId]} range={range} onBack={backToFloor} onSelectLine={openLine} />
          </div>
        )}
        {view === 'compare' && (
          <div className="absolute inset-0 overflow-y-auto">
            <ProductionComparison range={range} onOpenLine={openLine} />
          </div>
        )}
        {view === 'overview' && (
          <div className="absolute inset-0 overflow-y-auto">
            <ManagementOverview range={range} onOpenLine={openLine} />
          </div>
        )}
      </main>
    </div>
  )
}

// ---------- Overlays on the shopfloor view ----------
function ShopfloorOverlay({ summaryList, range, hoveredId, onHover, onOpen, onNav }) {
  const plant = useMemo(() => computeKpis(selectRecords(DATA, null, range), selectComplaints(DATA, null, range)), [range])
  const counts = { green: 0, yellow: 0, red: 0 }
  summaryList.forEach((s) => counts[s.status.level] !== undefined && counts[s.status.level]++)
  const openCA = summaryList.reduce((a, s) => a + s.qm.openCAs.length, 0)
  const belowFpy = summaryList.filter((s) => s.kpis.fpy < fpyTarget(s.line)).length

  return (
    <>
      {/* Plant status panel */}
      <div className="glass pointer-events-auto absolute left-4 top-4 z-30 w-[270px] rounded-xl p-4 fade-up">
        <div className="label-caps">Plant quality status</div>
        <div className="mt-0.5 text-[11px] text-ink-3">{rangeLabel(range)}</div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {['green', 'yellow', 'red'].map((k) => (
            <div key={k} className="rounded-lg border border-white/5 bg-white/[0.03] px-2 py-2 text-center">
              <div className="font-display text-2xl leading-none tnum" style={{ color: STATUS_META[k].text }}>
                {counts[k]}
              </div>
              <div className="mt-1 text-[10px] leading-tight text-ink-3">{STATUS_META[k].short}</div>
            </div>
          ))}
        </div>
        <dl className="mt-3 space-y-1.5 text-[12px]">
          <Row k="Units produced" v={fmtInt(plant.produced)} />
          <Row k="Plant defect rate" v={`${fmtPpm(plant.ppm)} PPM`} />
          <Row k="Plant FPY" v={fmtPct(plant.fpy, 2)} />
          <Row k="COPQ" v={fmtEur(plant.copq)} />
          <Row k="Open corrective actions" v={openCA} />
          <Row k="Lines below FPY target" v={belowFpy} warn={belowFpy > 0} />
        </dl>
        <button onClick={() => onNav('overview')} className="mt-3.5 w-full rounded-lg border border-brand/40 bg-brand/15 py-1.5 font-display text-[11.5px] tracking-wider text-brand-2 transition hover:bg-brand/30 hover:text-white">
          OPEN MANAGEMENT OVERVIEW
        </button>
      </div>

      {/* Line status board */}
      <div className="glass absolute right-4 top-4 z-30 w-[300px] rounded-xl p-3 fade-up">
        <div className="flex items-center justify-between px-1 pb-2">
          <span className="label-caps">Line status board</span>
          <span className="text-[10.5px] text-ink-3">PPM vs target</span>
        </div>
        <ul className="space-y-0.5">
          {summaryList.map((s) => {
            const pct = Math.min(1.6, s.status.ppmRatio) / 1.6
            const meta = STATUS_META[s.status.level]
            return (
              <li key={s.line.id}>
                <button
                  onMouseEnter={() => onHover(s.line.id)}
                  onMouseLeave={() => onHover(null)}
                  onClick={() => onOpen(s.line.id)}
                  className={`group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition ${hoveredId === s.line.id ? 'bg-brand/15' : 'hover:bg-white/[0.04]'}`}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full glow-dot" style={{ color: meta.color, background: meta.color }} />
                  <span className="w-[54px] shrink-0 font-display text-[11.5px] tracking-wider text-ink">{lineCode(s.line).replace('LINE ', 'L')}</span>
                  <span className="w-[86px] shrink-0 truncate text-[11.5px] text-ink-2">{s.line.name}</span>
                  <span className="relative h-1.5 flex-1 rounded-full bg-white/5">
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct * 100}%`, background: meta.color, opacity: 0.85 }} />
                    <span className="absolute -top-0.5 h-2.5 w-px bg-white/60" style={{ left: `${(1 / 1.6) * 100}%` }} />
                  </span>
                  <span className="w-[44px] shrink-0 text-right text-[11px] text-ink-2 tnum">{(s.kpis.ppm / 1000).toFixed(1)}k</span>
                </button>
              </li>
            )
          })}
        </ul>
        <div className="mt-2 flex items-center justify-between border-t border-white/5 px-1 pt-2 text-[10.5px] text-ink-3">
          <span className="whitespace-nowrap">│ = target</span>
          <span className="flex gap-2.5">
            {['green', 'yellow', 'red'].map((k) => (
              <span key={k} className="flex items-center gap-1 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_META[k].color }} />
                {STATUS_META[k].short}
              </span>
            ))}
          </span>
        </div>
      </div>

      {/* Interaction hint */}
      <div className="glass absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-full px-4 py-2 text-[11.5px] text-ink-2">
        <span className="flex items-center gap-1.5"><MousePointer2 size={13} className="text-brand-2" /> Hover a line for live status</span>
        <span className="h-3 w-px bg-white/10" />
        <span className="flex items-center gap-1.5"><Hand size={13} className="text-brand-2" /> Click to open its dashboard</span>
        <span className="h-3 w-px bg-white/10" />
        <span className="flex items-center gap-1.5"><Move3d size={13} className="text-brand-2" /> Drag to orbit · scroll to zoom</span>
      </div>
    </>
  )
}

function Row({ k, v, warn }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-ink-3">{k}</dt>
      <dd className={`font-medium tnum ${warn ? 'text-warn' : 'text-ink'}`}>{v}</dd>
    </div>
  )
}

