// Low-poly but proportionally realistic industrial equipment.
// Local line space: x = across the bay, z = along the flow (conveyor at x = 0).
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { M, box, cyl, sphere, CAR_PAINTS, CAR_RAW, CAR_GREY_PRIMER } from './assets'

export const B = ({ s, p, m, r, cast = true, recv = false }) => (
  <mesh geometry={box(...s)} material={m} position={p} rotation={r} castShadow={cast} receiveShadow={recv} />
)
export const C = ({ g, p, m, r, cast = true }) => <mesh geometry={cyl(...g)} material={m} position={p} rotation={r} castShadow={cast} />

// ---------- Conveyor ----------
export function Conveyor({ from = -7.6, to = 5.9, width = 1.16, height = 0.86 }) {
  const len = to - from
  const zc = (from + to) / 2
  const legs = []
  for (let z = from + 0.4; z <= to; z += 1.9) legs.push(z)
  return (
    <group>
      <B s={[width, 0.06, len]} p={[0, height, zc]} m={M.belt} recv />
      <B s={[0.07, 0.14, len]} p={[-width / 2 - 0.03, height + 0.02, zc]} m={M.steelLight} />
      <B s={[0.07, 0.14, len]} p={[width / 2 + 0.03, height + 0.02, zc]} m={M.steelLight} />
      {legs.map((z) => (
        <group key={z}>
          <B s={[0.07, height, 0.07]} p={[-width / 2, height / 2, z]} m={M.steel} />
          <B s={[0.07, height, 0.07]} p={[width / 2, height / 2, z]} m={M.steel} />
          <B s={[width, 0.05, 0.05]} p={[0, 0.25, z]} m={M.steel} />
        </group>
      ))}
    </group>
  )
}

// ---------- Industrial 6-axis robot ----------
export function Robot({ p, face = 1, scale = 1, speed = 1, phase = 0, tool = 'gripper', spark = false }) {
  const turret = useRef()
  const arm = useRef()
  const fore = useRef()
  const sparkRef = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + phase
    turret.current.rotation.y = (face > 0 ? 0 : Math.PI) + Math.sin(t * 0.7) * 0.55
    arm.current.rotation.z = -0.25 + Math.sin(t * 1.1) * 0.22
    fore.current.rotation.z = -0.55 + Math.sin(t * 1.1 + 1.2) * 0.3
    if (sparkRef.current) {
      const on = Math.sin(t * 7) > 0.2 && Math.random() > 0.25
      sparkRef.current.visible = on
      sparkRef.current.scale.setScalar(0.6 + Math.random() * 0.9)
    }
  })
  return (
    <group position={p} scale={scale}>
      <B s={[0.75, 0.08, 0.75]} p={[0, 0.04, 0]} m={M.steelDark} />
      <C g={[0.3, 0.34, 0.3, 18]} p={[0, 0.23, 0]} m={M.robotDark} />
      <group ref={turret} position={[0, 0.38, 0]}>
        <C g={[0.27, 0.29, 0.32, 18]} p={[0, 0.16, 0]} m={M.robot} />
        <B s={[0.36, 0.3, 0.42]} p={[-0.08, 0.38, 0]} m={M.robot} />
        <group ref={arm} position={[0.02, 0.5, 0]}>
          <C g={[0.13, 0.13, 0.34, 14]} p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} m={M.robotDark} />
          <B s={[0.2, 1.05, 0.22]} p={[0, 0.5, 0]} m={M.robot} />
          <group ref={fore} position={[0, 1.02, 0]}>
            <C g={[0.11, 0.11, 0.28, 14]} p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} m={M.robotDark} />
            <B s={[0.95, 0.17, 0.17]} p={[0.42, 0.02, 0]} m={M.robot} />
            <C g={[0.06, 0.06, 0.12, 10]} p={[0.95, 0, 0]} r={[0, 0, Math.PI / 2]} m={M.steelDark} />
            {tool === 'gripper' && (
              <group position={[1.04, -0.06, 0]}>
                <B s={[0.08, 0.16, 0.2]} p={[0, 0, 0]} m={M.steelLight} />
                <B s={[0.04, 0.14, 0.04]} p={[0.02, -0.12, 0.07]} m={M.steelLight} />
                <B s={[0.04, 0.14, 0.04]} p={[0.02, -0.12, -0.07]} m={M.steelLight} />
              </group>
            )}
            {tool === 'torch' && (
              <group position={[1.04, -0.05, 0]}>
                <C g={[0.035, 0.05, 0.3, 10]} p={[0.06, -0.12, 0]} r={[0, 0, 0.6]} m={M.steelLight} />
                {spark && <mesh ref={sparkRef} geometry={sphere(0.06, 8)} material={M.spark} position={[0.17, -0.27, 0]} />}
              </group>
            )}
            {tool === 'spotgun' && (
              <group position={[1.08, -0.1, 0]}>
                <B s={[0.22, 0.34, 0.1]} p={[0, -0.05, 0]} m={M.steelDark} />
                <B s={[0.05, 0.3, 0.05]} p={[0.08, -0.3, 0]} m={M.steelLight} />
                {spark && <mesh ref={sparkRef} geometry={sphere(0.05, 8)} material={M.spark} position={[0.08, -0.47, 0]} />}
              </group>
            )}
          </group>
        </group>
      </group>
    </group>
  )
}

// ---------- Manual workstation with operator ----------
export function Operator({ p, face = 1 }) {
  return (
    <group position={p} rotation={[0, face > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
      <B s={[0.3, 0.8, 0.2]} p={[0, 0.4, 0]} m={M.coverall} />
      <B s={[0.42, 0.55, 0.26]} p={[0, 1.08, 0]} m={M.vest} />
      <B s={[0.1, 0.5, 0.1]} p={[0.25, 1.05, 0.12]} r={[-0.6, 0, 0]} m={M.coverall} />
      <B s={[0.1, 0.5, 0.1]} p={[-0.25, 1.05, 0.12]} r={[-0.6, 0, 0]} m={M.coverall} />
      <mesh geometry={sphere(0.12, 14)} material={M.skin} position={[0, 1.5, 0]} castShadow />
      <mesh geometry={sphere(0.135, 14)} material={M.helmet} position={[0, 1.56, 0]} scale={[1, 0.6, 1]} castShadow />
    </group>
  )
}

export function Workstation({ p, face = 1, operator = true }) {
  const fx = face // bench sits beside conveyor, operator stands on the outside
  return (
    <group position={p}>
      <B s={[0.75, 0.06, 1.2]} p={[0, 0.9, 0]} m={M.machine} />
      <B s={[0.06, 0.88, 0.06]} p={[0.32, 0.44, 0.55]} m={M.steel} />
      <B s={[0.06, 0.88, 0.06]} p={[-0.32, 0.44, 0.55]} m={M.steel} />
      <B s={[0.06, 0.88, 0.06]} p={[0.32, 0.44, -0.55]} m={M.steel} />
      <B s={[0.06, 0.88, 0.06]} p={[-0.32, 0.44, -0.55]} m={M.steel} />
      <B s={[0.05, 0.9, 0.05]} p={[-0.3 * fx, 1.35, -0.5]} m={M.steel} />
      <B s={[0.05, 0.05, 1.1]} p={[-0.3 * fx, 1.8, 0]} m={M.steel} />
      <B s={[0.03, 0.3, 0.42]} p={[-0.26 * fx, 1.4, 0.2]} m={M.screen} />
      <B s={[0.3, 0.1, 0.24]} p={[0.05, 0.98, -0.3]} m={M.cardboard} />
      <B s={[0.22, 0.14, 0.2]} p={[0.05, 1.0, 0.25]} m={M.panel} />
      {operator && <Operator p={[-0.75 * fx, 0, 0.05]} face={fx} />}
    </group>
  )
}

// ---------- CNC machining centre ----------
export function CNC({ p, face = 1 }) {
  const blink = useRef()
  useFrame(({ clock }) => {
    if (blink.current) blink.current.material = Math.sin(clock.elapsedTime * 2 + p[2]) > 0 ? M.screen : M.panel
  })
  return (
    <group position={p}>
      <B s={[1.55, 1.95, 1.7]} p={[0, 0.975, 0]} m={M.machine} recv />
      <B s={[1.6, 0.18, 1.75]} p={[0, 0.09, 0]} m={M.machineDark} />
      <B s={[0.02, 0.75, 0.95]} p={[0.78 * face, 1.15, -0.1]} m={M.cncWindow} />
      <B s={[0.04, 0.08, 1.0]} p={[0.79 * face, 1.56, -0.1]} m={M.steelDark} />
      <B s={[0.12, 0.55, 0.38]} p={[0.82 * face, 1.25, 0.66]} m={M.panel} />
      <mesh ref={blink} geometry={box(0.02, 0.22, 0.26)} material={M.screen} position={[0.89 * face, 1.36, 0.66]} />
      <B s={[1.2, 0.35, 0.5]} p={[-0.25 * face, 1.98, -0.4]} m={M.machineDark} />
      <C g={[0.05, 0.05, 0.35, 10]} p={[0.55 * face, 2.12, 0.7]} m={M.steelDark} />
      <B s={[0.5, 0.55, 0.9]} p={[-1.0 * face, 0.27, 0.2]} m={M.machineDark} />
    </group>
  )
}

// ---------- Hydraulic press station ----------
export function Press({ p }) {
  const ram = useRef()
  useFrame(({ clock }) => {
    ram.current.position.y = 1.55 + Math.abs(Math.sin(clock.elapsedTime * 1.6 + p[2])) * 0.25
  })
  return (
    <group position={p}>
      <B s={[1.4, 0.5, 1.4]} p={[0, 0.25, 0]} m={M.machineDark} recv />
      <B s={[0.22, 2.4, 0.22]} p={[-0.5, 1.45, -0.5]} m={M.machine} />
      <B s={[0.22, 2.4, 0.22]} p={[0.5, 1.45, -0.5]} m={M.machine} />
      <B s={[0.22, 2.4, 0.22]} p={[-0.5, 1.45, 0.5]} m={M.machine} />
      <B s={[0.22, 2.4, 0.22]} p={[0.5, 1.45, 0.5]} m={M.machine} />
      <B s={[1.4, 0.4, 1.4]} p={[0, 2.75, 0]} m={M.machine} />
      <C g={[0.18, 0.18, 0.6, 14]} p={[0, 2.3, 0]} m={M.steelLight} />
      <mesh ref={ram} geometry={box(0.8, 0.18, 0.8)} material={M.steelDark} position={[0, 1.6, 0]} castShadow />
      <B s={[0.9, 0.1, 0.9]} p={[0, 0.55, 0]} m={M.steelLight} />
    </group>
  )
}

// ---------- Robot cell with safety fencing ----------
export function Fence({ w, l, h = 1.8, open = [] }) {
  const sides = [
    { k: 'n', s: [w, h, 0.02], p: [0, h / 2, -l / 2] },
    { k: 's', s: [w, h, 0.02], p: [0, h / 2, l / 2] },
    { k: 'w', s: [0.02, h, l], p: [-w / 2, h / 2, 0] },
    { k: 'e', s: [0.02, h, l], p: [w / 2, h / 2, 0] },
  ].filter((x) => !open.includes(x.k))
  const posts = [
    [-w / 2, -l / 2],
    [w / 2, -l / 2],
    [-w / 2, l / 2],
    [w / 2, l / 2],
    [-w / 2, 0],
    [w / 2, 0],
  ]
  return (
    <group>
      {sides.map((x) => (
        <group key={x.k}>
          <mesh geometry={box(...x.s)} material={M.fenceMesh} position={x.p} />
          <B s={x.k === 'n' || x.k === 's' ? [w, 0.05, 0.05] : [0.05, 0.05, l]} p={[x.p[0], h, x.p[2]]} m={M.fencePost} cast={false} />
        </group>
      ))}
      {posts.map(([x, z]) => (
        <B key={`${x}${z}`} s={[0.07, h, 0.07]} p={[x, h / 2, z]} m={M.fencePost} />
      ))}
    </group>
  )
}

export function WeldCell({ p, tool = 'torch', phase = 0 }) {
  return (
    <group position={p}>
      <Fence w={5.6} l={3.4} open={['n', 's']} />
      <B s={[1.0, 0.75, 1.2]} p={[0, 0.375, 0]} m={M.machineDark} />
      <B s={[0.9, 0.12, 1.1]} p={[0, 0.8, 0]} m={M.steelLight} />
      <Robot p={[-1.7, 0, -0.6]} face={1} tool={tool} spark phase={phase} speed={1.3} />
      <Robot p={[1.7, 0, 0.6]} face={-1} tool={tool} spark phase={phase + 2} speed={1.25} />
      <B s={[0.5, 1.6, 0.6]} p={[-2.45, 0.8, 1.1]} m={M.panel} />
      <B s={[0.02, 0.3, 0.3]} p={[-2.19, 1.25, 1.1]} m={M.screen} />
    </group>
  )
}

// ---------- Paint booth ----------
export function PaintBooth({ p, l = 7.4, w = 3.6, h = 2.9 }) {
  return (
    <group position={p}>
      <mesh geometry={box(w, h, l)} material={M.glass} position={[0, h / 2, 0]} />
      <B s={[w + 0.2, 0.35, l + 0.2]} p={[0, h + 0.17, 0]} m={M.white} />
      {[-l / 2, -l / 6, l / 6, l / 2].map((z) => (
        <group key={z}>
          <B s={[0.12, h, 0.12]} p={[-w / 2, h / 2, z]} m={M.white} />
          <B s={[0.12, h, 0.12]} p={[w / 2, h / 2, z]} m={M.white} />
        </group>
      ))}
      <B s={[w * 0.8, 0.04, l * 0.9]} p={[0, h - 0.05, 0]} m={M.lightPanel} cast={false} />
      <C g={[0.32, 0.32, l, 16]} p={[-0.8, h + 0.65, 0]} r={[Math.PI / 2, 0, 0]} m={M.steelLight} />
      <C g={[0.26, 0.26, l * 0.8, 16]} p={[0.9, h + 0.6, 0]} r={[Math.PI / 2, 0, 0]} m={M.steelLight} />
      <B s={[1.2, 1.0, 1.2]} p={[0, h + 0.8, -l / 2 + 0.6]} m={M.machine} />
      <Robot p={[-1.15, 0, -1.6]} face={1} tool="torch" speed={0.9} phase={1} />
      <Robot p={[1.15, 0, 1.2]} face={-1} tool="torch" speed={0.85} phase={3} />
    </group>
  )
}

export function Tunnel({ p, l = 2.2, w = 2.2, h = 2.2, m = M.machine }) {
  return (
    <group position={p}>
      <B s={[0.25, h, l]} p={[-w / 2, h / 2, 0]} m={m} />
      <B s={[0.25, h, l]} p={[w / 2, h / 2, 0]} m={m} />
      <B s={[w + 0.25, 0.3, l]} p={[0, h + 0.15, 0]} m={m} />
      <C g={[0.18, 0.18, 1.2, 12]} p={[0.5, h + 0.75, 0]} m={M.steelLight} />
    </group>
  )
}

// ---------- Testing equipment ----------
export function TestBooth({ p, l = 3.2, w = 3.2, h = 2.6, rollers = false }) {
  return (
    <group position={p}>
      <B s={[0.15, h, l]} p={[-w / 2, h / 2, 0]} m={M.panel} />
      <B s={[0.15, h, l]} p={[w / 2, h / 2, 0]} m={M.panel} />
      <B s={[w + 0.15, 0.2, l]} p={[0, h, 0]} m={M.machineDark} />
      <B s={[w * 0.7, 0.03, l * 0.8]} p={[0, h - 0.12, 0]} m={M.lightPanel} cast={false} />
      <B s={[0.03, 0.5, 0.8]} p={[-w / 2 + 0.09, 1.6, 0]} m={M.screen} />
      {rollers && (
        <group>
          <C g={[0.16, 0.16, 1.9, 16]} p={[0, 0.12, -0.7]} r={[0, 0, Math.PI / 2]} m={M.steelLight} />
          <C g={[0.16, 0.16, 1.9, 16]} p={[0, 0.12, 0.75]} r={[0, 0, Math.PI / 2]} m={M.steelLight} />
        </group>
      )}
    </group>
  )
}

export function Cabinet({ p, n = 3 }) {
  return (
    <group position={p}>
      {Array.from({ length: n }, (_, i) => (
        <group key={i} position={[0, 0, (i - (n - 1) / 2) * 0.62]}>
          <B s={[0.6, 2.0, 0.6]} p={[0, 1.0, 0]} m={M.machine} />
          <B s={[0.02, 0.3, 0.4]} p={[0.31, 1.4, 0]} m={i === 1 ? M.screen : M.panel} />
        </group>
      ))}
    </group>
  )
}

export function CalibrationTarget({ p, face = 1 }) {
  return (
    <group position={p}>
      <B s={[0.08, 1.5, 0.08]} p={[0, 0.75, 0]} m={M.steel} />
      <B s={[0.04, 1.0, 1.4]} p={[0.04 * face, 1.55, 0]} m={M.calTarget} />
      <B s={[0.05, 0.42, 0.42]} p={[0.05 * face, 1.75, -0.35]} m={M.black} cast={false} />
      <B s={[0.05, 0.42, 0.42]} p={[0.05 * face, 1.33, 0.35]} m={M.black} cast={false} />
      <B s={[0.7, 0.06, 0.7]} p={[0, 0.03, 0]} m={M.steelDark} />
    </group>
  )
}

export function CMM({ p }) {
  return (
    <group position={p}>
      <B s={[1.4, 0.75, 1.1]} p={[0, 0.375, 0]} m={M.machineDark} />
      <B s={[1.3, 0.12, 1.0]} p={[0, 0.81, 0]} m={M.panel} />
      <B s={[0.1, 0.9, 0.1]} p={[-0.6, 1.3, 0]} m={M.machine} />
      <B s={[0.1, 0.9, 0.1]} p={[0.6, 1.3, 0]} m={M.machine} />
      <B s={[1.35, 0.14, 0.18]} p={[0, 1.78, 0]} m={M.machine} />
      <B s={[0.08, 0.55, 0.08]} p={[0.1, 1.45, 0]} m={M.steelLight} />
    </group>
  )
}

// ---------- Logistics ----------
export function Pallet({ p, stack = 2, r = 0 }) {
  const boxes = []
  for (let y = 0; y < stack; y++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) boxes.push([i, y, j])
  return (
    <group position={p} rotation={[0, r, 0]}>
      <B s={[1.2, 0.14, 1.0]} p={[0, 0.07, 0]} m={M.wood} />
      {boxes.map(([i, y, j]) => (
        <B key={`${i}${y}${j}`} s={[0.56, 0.4, 0.46]} p={[(i - 0.5) * 0.58, 0.35 + y * 0.42, (j - 0.5) * 0.48]} m={M.cardboard} />
      ))}
    </group>
  )
}

export function Rack({ p, l = 3, h = 2.4, r = 0 }) {
  const levels = [0.35, 1.2, 2.05]
  return (
    <group position={p} rotation={[0, r, 0]}>
      {[-l / 2, 0, l / 2].map((z) => (
        <group key={z}>
          <B s={[0.07, h, 0.07]} p={[-0.4, h / 2, z]} m={M.rackUpright} />
          <B s={[0.07, h, 0.07]} p={[0.4, h / 2, z]} m={M.rackUpright} />
        </group>
      ))}
      {levels.map((y) => (
        <group key={y}>
          <B s={[0.07, 0.1, l]} p={[-0.4, y, 0]} m={M.rackBeam} />
          <B s={[0.07, 0.1, l]} p={[0.4, y, 0]} m={M.rackBeam} />
          <B s={[0.5, 0.32, 0.6]} p={[0, y + 0.21, -l / 4]} m={M.cardboard} />
          <B s={[0.5, 0.26, 0.55]} p={[0, y + 0.18, l / 4]} m={y > 1 ? M.panel : M.cardboard} />
        </group>
      ))}
    </group>
  )
}

export function StretchWrapper({ p }) {
  const ring = useRef()
  const table = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    ring.current.position.y = 0.6 + (Math.sin(t * 0.8) * 0.5 + 0.5) * 1.1
    table.current.rotation.y = t * 1.2
  })
  return (
    <group position={p}>
      <C g={[1.0, 1.0, 0.16, 28]} p={[0, 0.08, 0]} m={M.steelDark} />
      <group ref={table} position={[0, 0.16, 0]}>
        <Pallet p={[0, 0, 0]} stack={2} />
      </group>
      <B s={[0.22, 2.6, 0.22]} p={[1.35, 1.3, 0]} m={M.machine} />
      <group ref={ring} position={[0, 1, 0]}>
        <B s={[0.5, 0.2, 0.3]} p={[1.05, 0, 0]} m={M.machine} />
        <C g={[0.07, 0.07, 0.4, 10]} p={[0.78, 0, 0]} m={M.white} />
      </group>
    </group>
  )
}

export function InspectionGate({ z }) {
  return (
    <group position={[0, 0, z]}>
      <B s={[0.14, 2.3, 0.14]} p={[-1.05, 1.15, 0]} m={M.machine} />
      <B s={[0.14, 2.3, 0.14]} p={[1.05, 1.15, 0]} m={M.machine} />
      <B s={[2.3, 0.2, 0.32]} p={[0, 2.35, 0]} m={M.machine} />
      <B s={[0.18, 0.14, 0.2]} p={[-0.5, 2.18, 0]} m={M.black} />
      <B s={[0.18, 0.14, 0.2]} p={[0.5, 2.18, 0]} m={M.black} />
      <mesh geometry={box(1.96, 1.3, 0.01)} material={M.curtain} position={[0, 1.6, 0]} />
      <B s={[1.96, 0.025, 0.03]} p={[0, 2.24, 0]} m={M.curtainLine} cast={false} />
      <B s={[0.35, 0.5, 0.3]} p={[1.45, 1.1, 0]} m={M.panel} />
      <B s={[0.02, 0.24, 0.22]} p={[1.27, 1.2, 0]} m={M.screen} />
    </group>
  )
}

// ---------- Products travelling on the conveyor ----------
export function CarBody({ paint, primer }) {
  const m = primer === 'raw' ? CAR_RAW : primer === 'primer' ? CAR_GREY_PRIMER : CAR_PAINTS[paint % CAR_PAINTS.length]
  return (
    <group>
      <B s={[1.0, 0.36, 2.15]} p={[0, 0.2, 0]} m={m} />
      <B s={[0.88, 0.32, 1.05]} p={[0, 0.53, -0.12]} m={m} />
      <B s={[0.9, 0.22, 0.02]} p={[0, 0.54, 0.42]} r={[-0.5, 0, 0]} m={M.cncWindow} cast={false} />
      {primer !== 'raw' &&
        [
          [-0.47, 0.72],
          [0.47, 0.72],
          [-0.47, -0.68],
          [0.47, -0.68],
        ].map(([x, z]) => <C key={`${x}${z}`} g={[0.17, 0.17, 0.12, 14]} p={[x, 0.08, z]} r={[0, 0, Math.PI / 2]} m={M.rubber} />)}
    </group>
  )
}

export function Product({ type, i }) {
  switch (type) {
    case 'assembly':
      return (
        <group>
          <B s={[0.6, 0.26, 0.48]} p={[0, 0.13, 0]} m={M.machineDark} />
          <B s={[0.4, 0.1, 0.3]} p={[0, 0.31, 0]} m={M.steelLight} />
        </group>
      )
    case 'machining':
      return (
        <group>
          <B s={[0.62, 0.06, 0.62]} p={[0, 0.03, 0]} m={M.panel} />
          <C g={[0.2, 0.24, 0.32, 16]} p={[0, 0.22, 0]} m={M.steelLight} />
          <B s={[0.5, 0.12, 0.14]} p={[0, 0.12, 0]} m={M.steelLight} />
        </group>
      )
    case 'welding':
      return (
        <group>
          <B s={[0.95, 0.1, 0.12]} p={[0, 0.1, -0.32]} m={M.steelDark} />
          <B s={[0.95, 0.1, 0.12]} p={[0, 0.1, 0.32]} m={M.steelDark} />
          <B s={[0.12, 0.1, 0.76]} p={[-0.38, 0.1, 0]} m={M.steelDark} />
          <B s={[0.12, 0.1, 0.76]} p={[0.38, 0.1, 0]} m={M.steelDark} />
        </group>
      )
    case 'painting':
      return <CarBody paint={i} primer={i % 2 ? 'primer' : null} />
    case 'final':
    case 'testing':
      return <CarBody paint={i + 2} />
    case 'packaging':
      return <B s={[0.62, 0.44, 0.52]} p={[0, 0.22, 0]} m={M.cardboard} />
    default:
      return null
  }
}
