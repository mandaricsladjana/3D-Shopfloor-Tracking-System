// Camera used for the static isometric render that becomes the Power BI
// shopfloor background, plus the projection of each line's marker anchor into
// normalised image coordinates (0..1, origin bottom-left) for the scatter overlay.
import * as THREE from 'three'
import { OVERVIEW_CAMERA, HALL, linePlacement } from '../components/scene/assets.js'

// Must match the Power BI "floor" region (1384 x 928 px on the 1920 x 1080 page).
export const RENDER_SIZE = { width: 1384, height: 928 }
export const RENDER_FOV = 30

const target = new THREE.Vector3(...OVERVIEW_CAMERA.target)
const dir = new THREE.Vector3(...OVERVIEW_CAMERA.pos).sub(target).normalize()

function makeCamera(dist) {
  const cam = new THREE.PerspectiveCamera(RENDER_FOV, RENDER_SIZE.width / RENDER_SIZE.height, 0.5, 500)
  cam.position.copy(target).addScaledVector(dir, dist)
  cam.lookAt(target)
  cam.updateMatrixWorld()
  cam.updateProjectionMatrix()
  return cam
}

const corners = []
for (const x of [HALL.x0, HALL.x1]) for (const z of [HALL.z0, HALL.z1]) for (const y of [0, 2.5]) corners.push(new THREE.Vector3(x, y, z))

// Smallest distance at which the whole hall floor fits inside the frame with a small margin.
function fitDistance(margin = 0.97) {
  let lo = 10
  let hi = 200
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    const cam = makeCamera(mid)
    const fits = corners.every((c) => {
      const p = c.clone().project(cam)
      return Math.abs(p.x) <= margin && Math.abs(p.y) <= margin
    })
    if (fits) hi = mid
    else lo = mid
  }
  return hi
}

export const RENDER_DISTANCE = fitDistance()
export const RENDER_CAMERA = (() => {
  const cam = makeCamera(RENDER_DISTANCE)
  return { pos: cam.position.toArray(), target: target.toArray(), fov: RENDER_FOV }
})()

// Marker anchor: just in front of each line's aisle end (where the web app shows its tag).
export function markerAnchor(i) {
  const p = linePlacement(i)
  return [p.x, 0.3, p.z + (p.row === 0 ? 7.9 : -7.9)]
}

export function projectMarkers(count = 10) {
  const cam = makeCamera(RENDER_DISTANCE)
  return Array.from({ length: count }, (_, i) => {
    const v = new THREE.Vector3(...markerAnchor(i)).project(cam)
    return { x: (v.x + 1) / 2, y: (v.y + 1) / 2 }
  })
}
