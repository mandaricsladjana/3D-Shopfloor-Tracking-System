import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Grid } from '@react-three/drei'
import { M, HALL, box, plane } from './assets'
import { B } from './machines'

const COL_X = [-20, -12, -4, 4, 12, 20]
const COL_Z = [-22.3]

function Walls() {
  const w = HALL.x1 - HALL.x0
  const d = HALL.z1 - HALL.z0
  const windows = []
  for (let x = HALL.x0 + 3; x < HALL.x1 - 2; x += 5) windows.push(x)
  const sideWindows = []
  for (let z = HALL.z0 + 3; z < HALL.z1 - 2; z += 5) sideWindows.push(z)
  return (
    <group>
      {/* back wall */}
      <B s={[w + 0.8, HALL.h, 0.4]} p={[0, HALL.h / 2, HALL.z0 - 0.2]} m={M.wall} recv />
      <B s={[w + 0.8, 1.3, 0.45]} p={[0, 0.65, HALL.z0 - 0.15]} m={M.wallLow} />
      {windows.map((x) => (
        <mesh key={x} geometry={box(3.6, 2.2, 0.05)} material={M.window} position={[x, 7.2, HALL.z0 + 0.02]} />
      ))}
      {/* left wall */}
      <B s={[0.4, HALL.h, d]} p={[HALL.x0 - 0.2, HALL.h / 2, 0]} m={M.wall} recv />
      <B s={[0.45, 1.3, d]} p={[HALL.x0 - 0.15, 0.65, 0]} m={M.wallLow} />
      {sideWindows.map((z) => (
        <mesh key={z} geometry={box(0.05, 2.2, 3.6)} material={M.window} position={[HALL.x0 + 0.02, 7.2, z]} />
      ))}
      {/* roll-up dock doors on back wall */}
      {[-14, 14].map((x) => (
        <group key={x}>
          <B s={[4.2, 4.6, 0.1]} p={[x, 2.3, HALL.z0 + 0.05]} m={M.steelDark} />
          {[0.6, 1.4, 2.2, 3.0, 3.8].map((y) => (
            <B key={y} s={[4.1, 0.04, 0.12]} p={[x, y, HALL.z0 + 0.08]} m={M.steel} cast={false} />
          ))}
        </group>
      ))}
      {/* low curb on open (cut-away) sides */}
      <B s={[w, 0.25, 0.25]} p={[0, 0.125, HALL.z1]} m={M.wallLow} />
      <B s={[0.25, 0.25, d]} p={[HALL.x1, 0.125, 0]} m={M.wallLow} />
    </group>
  )
}

function Structure() {
  const d = HALL.z1 - HALL.z0
  return (
    <group>
      {COL_X.map((x) =>
        COL_Z.map((z) => (
          <group key={`${x}${z}`}>
            <B s={[0.4, HALL.h, 0.3]} p={[x, HALL.h / 2, z]} m={M.steel} />
            <B s={[0.9, 0.12, 0.9]} p={[x, 0.06, z]} m={M.steelDark} />
          </group>
        )),
      )}
      {/* eaves beams only — the roof is cut away so the shopfloor stays visible */}
      <B s={[HALL.x1 - HALL.x0, 0.35, 0.3]} p={[0, HALL.h, HALL.z0]} m={M.steel} cast={false} />
      <B s={[0.3, 0.35, d]} p={[HALL.x0, HALL.h, 0]} m={M.steel} cast={false} />
      {COL_X.map((x) => (
        <B key={x} s={[0.25, 0.25, 1.6]} p={[x, HALL.h - 0.3, HALL.z0 + 0.8]} m={M.steel} cast={false} />
      ))}
    </group>
  )
}

function Aisle() {
  const w = HALL.x1 - HALL.x0
  const dashes = []
  for (let x = HALL.x0 + 1; x < HALL.x1 - 1; x += 2.2) dashes.push(x)
  return (
    <group>
      <mesh geometry={plane(w, 4.2)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]} material={M.aisle} receiveShadow />
      <mesh geometry={plane(w, 0.12)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -2.05]} material={M.safety} />
      <mesh geometry={plane(w, 0.12)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 2.05]} material={M.safety} />
      {dashes.map((x) => (
        <mesh key={x} geometry={plane(1.1, 0.08)} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, 0]} material={M.aisleLine} />
      ))}
      {/* perimeter walkway */}
      <mesh geometry={plane(w - 1, 0.1)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, HALL.z1 - 0.6]} material={M.safety} />
      <mesh geometry={plane(w - 1, 0.1)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, HALL.z0 + 1.6]} material={M.safety} />
    </group>
  )
}

function AGV({ z, speed, offset }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    const span = 38
    const t = (clock.elapsedTime * speed + offset) % (2 * span)
    const x = t < span ? -19 + t : 19 - (t - span)
    ref.current.position.x = x
    ref.current.rotation.y = t < span ? 0 : Math.PI
  })
  return (
    <group ref={ref} position={[0, 0, z]}>
      <B s={[1.4, 0.32, 0.9]} p={[0, 0.2, 0]} m={M.machineDark} />
      <B s={[1.2, 0.04, 0.8]} p={[0, 0.38, 0]} m={M.steelLight} />
      <mesh geometry={box(0.04, 0.06, 0.7)} material={M.agvLight} position={[0.71, 0.25, 0]} />
      <B s={[1.0, 0.45, 0.7]} p={[0, 0.63, 0]} m={M.cardboard} />
    </group>
  )
}

export default function FactoryBuilding() {
  return (
    <group dispose={null}>
      <mesh geometry={plane(400, 400)} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.21, 0]} material={M.ground} receiveShadow />
      <B s={[HALL.x1 - HALL.x0, 0.2, HALL.z1 - HALL.z0]} p={[0, -0.1, 0]} m={M.concrete} cast={false} recv />
      <Grid
        position={[0, 0.003, 0]}
        args={[HALL.x1 - HALL.x0, HALL.z1 - HALL.z0]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#30333a"
        sectionSize={8}
        sectionThickness={0.9}
        sectionColor="#3a3d46"
        fadeDistance={160}
        infiniteGrid={false}
      />
      <Walls />
      <Structure />
      <Aisle />
      <AGV z={0.9} speed={2.2} offset={0} />
      <AGV z={-0.9} speed={1.8} offset={30} />
    </group>
  )
}
