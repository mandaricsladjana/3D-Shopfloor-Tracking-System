import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { M, BAY, box, cyl, plane, floorTextTexture, linePlacement, STATUS_COLORS } from './assets'
import {
  B, Conveyor, Robot, Workstation, CNC, Press, WeldCell, PaintBooth, Tunnel, TestBooth, Cabinet,
  CalibrationTarget, CMM, Pallet, Rack, StretchWrapper, InspectionGate, Product,
} from './machines'

const CONVEYOR = { from: -7.6, to: 5.9 }
const BRAND = '#8b5cf6'

// Equipment layout per line type (stations OP10 → OP50 along the flow)
function Equipment({ type, seed }) {
  switch (type) {
    case 'assembly':
      return (
        <>
          <Rack p={[-2.85, 0, -6.4]} l={2.6} />
          <Robot p={[-1.25, 0, -5.4]} face={1} phase={seed} />
          <Workstation p={[1.05, 0, -5.4]} face={-1} />
          <Press p={[-1.65, 0, -2.5]} />
          <Robot p={[1.35, 0, -2.4]} face={-1} phase={seed + 1} />
          <Workstation p={[-1.05, 0, 0.5]} face={1} />
          <Workstation p={[1.05, 0, 0.5]} face={-1} />
          <Robot p={[-1.3, 0, 2.7]} face={1} phase={seed + 2} speed={1.2} />
          <Cabinet p={[2.55, 0, 2.6]} n={2} />
        </>
      )
    case 'machining':
      return (
        <>
          <CNC p={[-2.05, 0, -5.8]} face={1} />
          <CNC p={[2.05, 0, -5.8]} face={-1} />
          <CNC p={[-2.05, 0, -3.1]} face={1} />
          <CNC p={[2.05, 0, -3.1]} face={-1} />
          <Tunnel p={[0, 0, -0.3]} l={2.0} w={2.1} h={2.0} />
          <Workstation p={[-1.05, 0, 2.2]} face={1} />
          <CMM p={[2.1, 0, 2.2]} />
        </>
      )
    case 'welding':
      return (
        <>
          <WeldCell p={[0, 0, -5.2]} tool="torch" phase={seed} />
          <WeldCell p={[0, 0, -1.0]} tool="spotgun" phase={seed + 1.5} />
          <Rack p={[-2.85, 0, 2.6]} l={2.6} />
          <Workstation p={[1.05, 0, 2.5]} face={-1} />
        </>
      )
    case 'painting':
      return (
        <>
          <Tunnel p={[0, 0, -6.6]} l={1.8} w={2.4} h={2.4} />
          <PaintBooth p={[0, 0, -1.4]} l={6.4} />
          <Workstation p={[-1.25, 0, 3.0]} face={1} />
          <Cabinet p={[2.6, 0, 3.0]} n={2} />
        </>
      )
    case 'final':
      return (
        <>
          <Rack p={[2.95, 0, -4.6]} l={3.2} />
          <Workstation p={[-1.25, 0, -5.4]} face={1} />
          <Workstation p={[1.25, 0, -5.6]} face={-1} />
          <Workstation p={[-1.25, 0, -2.6]} face={1} />
          <Workstation p={[1.25, 0, -2.2]} face={-1} />
          <Tunnel p={[0, 0, 0.5]} l={1.6} w={2.5} h={2.5} m={M.machineDark} />
          <Cabinet p={[2.6, 0, 0.6]} n={2} />
          <Workstation p={[-1.25, 0, 2.7]} face={1} />
        </>
      )
    case 'testing':
      return (
        <>
          <TestBooth p={[0, 0, -5.6]} l={2.8} w={3.0} />
          <Cabinet p={[-2.4, 0, -2.4]} n={3} />
          <Workstation p={[1.25, 0, -2.4]} face={-1} />
          <TestBooth p={[0, 0, 0.6]} l={3.0} w={3.2} rollers />
          <CalibrationTarget p={[-2.3, 0, 3.0]} face={1} />
          <CalibrationTarget p={[2.3, 0, 3.0]} face={-1} />
        </>
      )
    case 'packaging':
      return (
        <>
          <Workstation p={[-1.05, 0, -6.0]} face={1} />
          <Cabinet p={[1.4, 0, -6.0]} n={1} />
          <Robot p={[-1.5, 0, -2.8]} face={1} scale={1.3} phase={seed} speed={0.9} />
          <Pallet p={[-2.6, 0, -4.6]} stack={2} />
          <Pallet p={[2.4, 0, -3.0]} stack={3} />
          <StretchWrapper p={[1.9, 0, 1.0]} />
          <Pallet p={[-2.3, 0, 1.6]} stack={2} />
        </>
      )
    default:
      return null
  }
}

const CAR_TYPES = new Set(['painting', 'final', 'testing'])

function MovingProducts({ type }) {
  const isCar = CAR_TYPES.has(type)
  const n = isCar ? 5 : 9
  const len = CONVEYOR.to - CONVEYOR.from - 0.6
  const speed = isCar ? 0.32 : 0.55
  const refs = useRef([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed
    refs.current.forEach((g, i) => {
      if (!g) return
      g.position.z = CONVEYOR.from + 0.3 + (((t + (i * len) / n) % len) + len) % len
    })
  })
  return (
    <group position={[0, 0.89, 0]}>
      {Array.from({ length: n }, (_, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)}>
          <Product type={type} i={i} />
        </group>
      ))}
    </group>
  )
}

function Andon({ status, p }) {
  const red = useRef()
  useFrame(({ clock }) => {
    if (red.current && status === 'red') red.current.visible = Math.sin(clock.elapsedTime * 6) > -0.3
  })
  const lamp = (key, y, on, color) => (
    <mesh key={key} ref={key === 'red' ? red : undefined} geometry={cyl(0.09, 0.09, 0.15, 14)} position={[0, y, 0]}>
      {on ? <meshBasicMaterial color={color} toneMapped={false} /> : <meshStandardMaterial color="#2a2a30" roughness={0.4} />}
    </mesh>
  )
  return (
    <group position={p}>
      <mesh geometry={cyl(0.025, 0.025, 2.2, 8)} material={M.steel} position={[0, 1.1, 0]} />
      <mesh geometry={cyl(0.1, 0.1, 0.06, 14)} material={M.black} position={[0, 2.17, 0]} />
      {lamp('green', 2.28, status === 'green', '#22e05a')}
      {lamp('yellow', 2.44, status === 'yellow', '#ffc21a')}
      {lamp('red', 2.6, status === 'red', '#ff3b3b')}
      <mesh geometry={cyl(0.1, 0.1, 0.05, 14)} material={M.black} position={[0, 2.7, 0]} />
    </group>
  )
}

export default function ProductionLine({ line, index, summary, hovered, selected, dimmed, onHover, onSelect }) {
  const place = linePlacement(index)
  const status = summary?.status.level || 'none'
  const statusColor = STATUS_COLORS[status]
  const floorTex = useMemo(() => floorTextTexture(`LINE ${String(line.no).padStart(2, '0')}`), [line.no])
  const active = hovered || selected
  const hasStatus = status !== 'none'
  // bay outline carries the status colour; violet while hovered / selected
  const stripeColor = selected ? '#a78bfa' : hovered ? '#8b5cf6' : hasStatus ? statusColor : '#9f8424'
  const W = BAY.w - 0.2
  const L = BAY.l - 0.2

  return (
    <group position={[place.x, 0, place.z]} rotation={[0, place.rot, 0]} dispose={null}>
      {/* Production zone floor */}
      <mesh geometry={plane(W, L)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <meshStandardMaterial
          color={dimmed ? '#202227' : '#272a31'}
          roughness={0.85}
          emissive={BRAND}
          emissiveIntensity={selected ? 0.09 : hovered ? 0.06 : 0}
        />
      </mesh>
      {/* Safety perimeter */}
      {[
        [W, 0.16, 0, -L / 2],
        [W, 0.16, 0, L / 2],
        [0.16, L, -W / 2, 0],
        [0.16, L, W / 2, 0],
      ].map(([w, l, x, z], i) => (
        <mesh key={i} geometry={plane(w, l)} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.014, z]}>
          <meshBasicMaterial color={stripeColor} toneMapped={!active && !hasStatus} />
        </mesh>
      ))}
      {/* Selection outline glow */}
      {active && (
        <group>
          {[
            [W + 0.5, 0.08, 0, -L / 2 - 0.25],
            [W + 0.5, 0.08, 0, L / 2 + 0.25],
            [0.08, L + 0.5, -W / 2 - 0.25, 0],
            [0.08, L + 0.5, W / 2 + 0.25, 0],
          ].map(([w, l, x, z], i) => (
            <mesh key={i} geometry={box(w, 0.06, l)} position={[x, 0.03, z]}>
              <meshBasicMaterial color={selected ? '#c4b5fd' : '#a78bfa'} toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}
      {/* Status tint on the bay floor */}
      {hasStatus && !dimmed && (
        <mesh geometry={plane(W - 0.3, L - 0.3)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <meshBasicMaterial color={statusColor} transparent opacity={status === 'red' ? 0.11 : 0.07} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      {/* Painted floor marking */}
      <mesh geometry={plane(3.2, 0.8)} rotation={[-Math.PI / 2, 0, place.row === 1 ? Math.PI : 0]} position={[-0.9, 0.016, 7.75]}>
        <meshBasicMaterial map={floorTex} transparent depthWrite={false} />
      </mesh>
      {/* Status strip at the aisle edge */}
      <mesh geometry={box(W, 0.05, 0.4)} position={[0, 0.03, L / 2 - 0.2]}>
        <meshBasicMaterial color={statusColor} toneMapped={false} />
      </mesh>

      <Conveyor from={CONVEYOR.from} to={CONVEYOR.to} width={CAR_TYPES.has(line.type) ? 1.3 : 1.16} />
      <MovingProducts type={line.type} />
      <Equipment type={line.type} seed={index * 1.37} />
      <InspectionGate z={4.6} />
      <Pallet p={[1.6, 0, 6.9]} stack={1} />
      <Andon status={status} p={[2.95, 0, 7.7]} />

      {/* Overhead light fixture */}
      <group position={[0, 7.4, 0]}>
        <mesh geometry={box(0.5, 0.12, 13)} material={M.lightHousing} />
        <mesh geometry={box(0.36, 0.02, 12.6)} material={M.lightPanel} position={[0, -0.07, 0]} />
        <mesh geometry={cyl(0.01, 0.01, 2.6, 4)} material={M.steel} position={[0, 1.3, -5]} />
        <mesh geometry={cyl(0.01, 0.01, 2.6, 4)} material={M.steel} position={[0, 1.3, 5]} />
      </group>

      {/* Interaction volume: one invisible box per bay gives stable hover / click */}
      <mesh
        geometry={box(BAY.w, 4.6, BAY.l)}
        position={[0, 2.3, 0]}
        onPointerOver={(e) => {
          e.stopPropagation()
          onHover(line.id)
        }}
        onPointerOut={(e) => {
          e.stopPropagation()
          onHover(null)
        }}
        onClick={(e) => {
          e.stopPropagation()
          onSelect(line.id)
        }}
      >
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}

