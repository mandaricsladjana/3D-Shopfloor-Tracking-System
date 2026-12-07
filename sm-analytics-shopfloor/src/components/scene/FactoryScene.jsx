import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import FactoryBuilding from './FactoryBuilding'
import ProductionLine from './ProductionLine'
import LineInformationCard from '../LineInformationCard'
import { OVERVIEW_CAMERA, lineCameraFocus, linePlacement, STATUS_COLORS } from './assets'
import { LINES } from '../../data/config'

// Smoothly flies the camera between the plant overview and a selected line.
function CameraRig({ focus }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const animating = useRef(true)
  const goal = useMemo(() => ({ pos: new THREE.Vector3(...focus.pos), target: new THREE.Vector3(...focus.target) }), [focus])
  useEffect(() => {
    animating.current = true
  }, [goal])
  useEffect(() => {
    if (!controls) return
    const stop = () => (animating.current = false)
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])
  useFrame((_, dt) => {
    if (!animating.current || !controls) return
    const k = 1 - Math.exp(-dt * 3)
    camera.position.lerp(goal.pos, k)
    controls.target.lerp(goal.target, k)
    controls.update()
    if (camera.position.distanceTo(goal.pos) < 0.03 && controls.target.distanceTo(goal.target) < 0.03) animating.current = false
  })
  return null
}


// Projects 3D anchor points to screen space every frame and moves DOM overlays
// (line tags, hover card) accordingly. Lighter than one React root per label.
const _v = new THREE.Vector3()
function LabelProjector({ anchors, refs }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  useFrame(() => {
    for (const a of anchors) {
      const el = refs.current[a.id]
      if (!el) continue
      _v.set(a.pos[0], a.pos[1], a.pos[2]).project(camera)
      const hidden = _v.z > 1 || Math.abs(_v.x) > 1.2 || Math.abs(_v.y) > 1.2
      el.style.visibility = hidden ? 'hidden' : 'visible'
      el.style.transform = `translate3d(${((_v.x + 1) / 2) * size.width}px, ${((1 - _v.y) / 2) * size.height}px, 0)`
    }
  })
  return null
}

// Hands the camera and orbit controls to the host (Power BI visual zoom buttons).
function ControlsBridge({ onReady }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  useEffect(() => {
    if (onReady && controls) onReady({ camera, controls })
  }, [camera, controls, onReady])
  return null
}

function lineAnchor(i, y, dz) {
  const p = linePlacement(i)
  return [p.x, y, p.z + (p.row === 0 ? dz : -dz)]
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <hemisphereLight args={['#c9cfff', '#16161a', 0.7]} />
      <directionalLight
        position={[26, 46, 20]}
        intensity={2.3}
        color="#fff4e8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={10}
        shadow-camera-far={120}
      />
      <directionalLight position={[-30, 25, -20]} intensity={0.45} color="#a99bff" />
      <pointLight position={[0, 6, 0]} intensity={60} distance={30} color="#b6a8ff" decay={2} />
    </>
  )
}

export default function FactoryScene({ summaries, hoveredId, selectedId, onHover, onSelect, paused = false, overview = OVERVIEW_CAMERA, fov = 30, showLabels = true, renderMode = false, cardHint, minDistance = 12, onControlsReady }) {
  const selectedIndex = LINES.findIndex((l) => l.id === selectedId)
  const focus = useMemo(() => (selectedIndex >= 0 ? lineCameraFocus(selectedIndex) : overview), [selectedIndex, overview])
  const hoverIndex = LINES.findIndex((l) => l.id === hoveredId)
  const hoverPlace = hoverIndex >= 0 ? linePlacement(hoverIndex) : null

  const labelRefs = useRef({})
  const anchors = useMemo(
    () => [
      ...LINES.map((l, i) => ({ id: l.id, pos: lineAnchor(i, 3.3, 7.6) })),
      { id: '__card', pos: hoverIndex >= 0 ? lineAnchor(hoverIndex, 4.6, 0) : [0, -100, 0] },
    ],
    [hoverIndex],
  )
  const hoverSummary = hoverPlace && hoveredId !== selectedId ? summaries[hoveredId] : null

  useEffect(() => {
    document.body.style.cursor = hoveredId ? 'pointer' : 'auto'
    return () => (document.body.style.cursor = 'auto')
  }, [hoveredId])

  return (
    <div className="relative h-full w-full overflow-hidden">
    <Canvas
      shadows
      dpr={[1, 1.75]}
      frameloop={paused ? 'never' : 'always'}
      camera={{ position: overview.pos, fov, near: 0.5, far: 500 }}
      gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: renderMode }}
      onPointerMissed={() => onHover(null)}
    >
      <color attach="background" args={['#0a0a0c']} />
      <fog attach="fog" args={['#0a0a0c', 90, 190]} />
      <Lights />
      <FactoryBuilding />
      {LINES.map((line, i) => (
        <ProductionLine
          key={line.id}
          line={line}
          index={i}
          summary={summaries[line.id]}
          hovered={hoveredId === line.id}
          selected={selectedId === line.id}
          dimmed={!!selectedId && selectedId !== line.id}
          onHover={onHover}
          onSelect={onSelect}
        />
      ))}
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={minDistance}
        maxDistance={110}
        maxPolarAngle={1.2}
        minPolarAngle={0.35}
        target={overview.target}
      />
      <CameraRig focus={focus} />
      <LabelProjector anchors={anchors} refs={labelRefs} />
      <ControlsBridge onReady={onControlsReady} />
    </Canvas>

    {/* DOM overlays positioned by LabelProjector */}
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" style={{ display: showLabels ? undefined : 'none' }}>
      {LINES.map((line) => {
        const st = summaries[line.id]?.status.level || 'none'
        const color = STATUS_COLORS[st]
        const active = hoveredId === line.id || selectedId === line.id
        const dimmed = !!selectedId && selectedId !== line.id
        return (
          <div key={line.id} ref={(el) => (labelRefs.current[line.id] = el)} className="absolute left-0 top-0 will-change-transform">
            <div
              className={`flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 font-display text-[11px] tracking-wider transition-all duration-200 ${
                active ? 'scale-110 border-brand/70 bg-[#1a1328]/95 text-white' : 'border-white/10 bg-black/70 text-ink-2'
              } ${dimmed ? 'opacity-40' : ''}`}
            >
              <span className="inline-block h-1.5 w-1.5 rounded-full glow-dot" style={{ color, background: color }} />
              L{String(line.no).padStart(2, '0')}
              <span className="text-ink-3">·</span>
              <span className="uppercase">{line.name}</span>
            </div>
          </div>
        )
      })}
    </div>
    <div className="pointer-events-none absolute inset-0 z-[35]">
      <div ref={(el) => (labelRefs.current.__card = el)} className="absolute left-0 top-0">
        {hoverSummary && (
          <div key={hoveredId} style={{ transform: 'translate(-50%, calc(-100% - 12px))' }}>
            <LineInformationCard summary={hoverSummary} hint={cardHint} />
          </div>
        )}
      </div>
    </div>
    </div>
  )
}
