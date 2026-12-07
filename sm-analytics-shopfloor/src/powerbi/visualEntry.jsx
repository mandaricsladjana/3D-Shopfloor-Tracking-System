// Entry for the Power BI custom visual "SM Shopfloor 3D".
// Bundled (vite.pbi.config.js) into one IIFE that the pbiviz visual loads; it exposes
// window.SMShopfloor3D.mount(element, host) and renders the same live 3D factory as the web app,
// with line status and the hover card fed by measures from the Power BI model.
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import * as THREE from 'three'
import FactoryScene from '../components/scene/FactoryScene'
import { OVERVIEW_CAMERA } from '../components/scene/assets'
import { LINE_BY_ID } from '../data/config'
import css from '../index.css?inline'

const LEVEL = { 1: 'green', 2: 'yellow', 3: 'red' }
const MIN_DIST = 5
const MAX_DIST = 110

// rows: [{ id, ppm, fpy, produced, scrapRate, copq, complaints, statusLevel }] — fpy and scrapRate as 0–1 fractions
function toSummaries(rows) {
  const out = {}
  for (const r of rows) {
    const line = LINE_BY_ID[r.id]
    if (!line) continue
    out[r.id] = {
      line,
      kpis: {
        ppm: r.ppm || 0,
        fpy: (r.fpy || 0) * 100,
        produced: r.produced || 0,
        scrapRate: (r.scrapRate || 0) * 100,
        copq: r.copq || 0,
        complaints: r.complaints || 0,
      },
      status: { level: (r.produced && LEVEL[r.statusLevel]) || 'none' },
    }
  }
  return out
}

function ZoomButton({ title, onClick, children }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-md border border-white/10 bg-black/70 text-ink-2 transition hover:border-brand/60 hover:text-white"
    >
      {children}
    </button>
  )
}

function Shopfloor3D({ store, host }) {
  const [state, setState] = useState(store.state)
  const [hoveredId, setHoveredId] = useState(null)
  const [overview, setOverview] = useState(OVERVIEW_CAMERA)
  const rig = useRef(null)
  const hoveredRef = useRef(null)
  hoveredRef.current = hoveredId

  useEffect(() => {
    store.listener = setState
    return () => (store.listener = null)
  }, [store])

  const onControlsReady = useCallback((r) => (rig.current = r), [])

  // Dolly the camera toward / away from the orbit target (same as the mouse wheel).
  const zoom = (factor) => {
    const r = rig.current
    if (!r) return
    const { camera, controls } = r
    const offset = new THREE.Vector3().subVectors(camera.position, controls.target)
    const dist = THREE.MathUtils.clamp(offset.length() * factor, MIN_DIST, MAX_DIST)
    camera.position.copy(controls.target).add(offset.setLength(dist))
    controls.dispatchEvent({ type: 'start' }) // stops an in-flight camera fly-to
    controls.update()
  }
  const resetView = () => {
    host.select(null)
    setOverview({ ...OVERVIEW_CAMERA }) // new object → camera flies back to the overview
  }

  const onContextMenu = (e) => {
    e.preventDefault()
    host.contextMenu(hoveredRef.current, e.clientX, e.clientY)
  }

  return (
    <div className="relative h-full w-full" onContextMenu={onContextMenu}>
      <FactoryScene
        summaries={state.summaries}
        hoveredId={hoveredId}
        selectedId={state.selectedId}
        onHover={setHoveredId}
        onSelect={(id) => host.select(id === state.selectedId ? null : id)}
        overview={overview}
        minDistance={MIN_DIST}
        cardHint="Click to focus · right-click to drill through"
        onControlsReady={onControlsReady}
      />
      <div className="absolute right-3 top-3 z-40 flex flex-col gap-1.5">
        <ZoomButton title="Zoom in" onClick={() => zoom(0.75)}>
          <Plus size={16} />
        </ZoomButton>
        <ZoomButton title="Zoom out" onClick={() => zoom(1.33)}>
          <Minus size={16} />
        </ZoomButton>
        <ZoomButton title="Reset view" onClick={resetView}>
          <RotateCcw size={15} />
        </ZoomButton>
      </div>
      <div className="pointer-events-none absolute bottom-2.5 left-3 z-40 font-display text-[10.5px] uppercase tracking-[0.14em] text-ink-3">
        Drag to rotate · right-drag to pan · scroll to zoom
      </div>
    </div>
  )
}

export function mount(element, host) {
  if (!document.getElementById('sm-shopfloor-3d-css')) {
    const style = document.createElement('style')
    style.id = 'sm-shopfloor-3d-css'
    style.textContent = css
    document.head.appendChild(style)
  }
  const store = { state: { summaries: {}, selectedId: null }, listener: null }
  const root = createRoot(element)
  root.render(
    <StrictMode>
      <Shopfloor3D store={store} host={host} />
    </StrictMode>,
  )
  return {
    update(rows, selectedId) {
      store.state = { summaries: toSummaries(rows), selectedId: selectedId || null }
      store.listener?.(store.state)
    },
    destroy() {
      root.unmount()
    },
  }
}
