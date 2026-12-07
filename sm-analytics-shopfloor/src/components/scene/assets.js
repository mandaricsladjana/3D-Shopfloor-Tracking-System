// Shared materials, cached geometries, layout and textures for the factory scene.
// Sharing these keeps ~1,000 meshes cheap to render.
import * as THREE from 'three'

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15, ...o })

export const M = {
  concrete: std('#2a2c31', { roughness: 0.95, metalness: 0 }),
  ground: std('#0e0f12', { roughness: 1, metalness: 0 }),
  aisle: std('#33363d', { roughness: 0.9, metalness: 0 }),
  wall: std('#202227', { roughness: 0.9 }),
  wallLow: std('#17181c', { roughness: 0.9 }),
  window: std('#1c2333', { emissive: '#3a4a70', emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.4 }),
  steel: std('#4a4e57', { metalness: 0.65, roughness: 0.45 }),
  steelLight: std('#b9bdc5', { metalness: 0.7, roughness: 0.35 }),
  steelDark: std('#33363c', { metalness: 0.6, roughness: 0.5 }),
  machine: std('#d3d6dc', { metalness: 0.25, roughness: 0.5 }),
  machineDark: std('#2e3138', { metalness: 0.3, roughness: 0.55 }),
  panel: std('#3b3f48', { metalness: 0.3, roughness: 0.5 }),
  robot: std('#c27a2c', { metalness: 0.35, roughness: 0.42 }),
  robotDark: std('#26282d', { metalness: 0.5, roughness: 0.5 }),
  belt: std('#16171a', { roughness: 0.95, metalness: 0 }),
  glass: new THREE.MeshStandardMaterial({ color: '#9fb8d8', transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.2, depthWrite: false }),
  screen: new THREE.MeshStandardMaterial({ color: '#0d0b1a', emissive: '#6d5cf0', emissiveIntensity: 0.9 }),
  cncWindow: new THREE.MeshStandardMaterial({ color: '#0b1220', emissive: '#2f6fb0', emissiveIntensity: 0.45, roughness: 0.2 }),
  fencePost: std('#c9a227', { metalness: 0.3, roughness: 0.5 }),
  fenceMesh: new THREE.MeshStandardMaterial({ color: '#7d828c', transparent: true, opacity: 0.22, metalness: 0.5, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide }),
  safety: new THREE.MeshBasicMaterial({ color: '#9f8424' }),
  aisleLine: new THREE.MeshBasicMaterial({ color: '#b8b8b0' }),
  lightPanel: new THREE.MeshBasicMaterial({ color: '#e9ecff', toneMapped: false }),
  lightHousing: std('#2a2c31', { metalness: 0.6 }),
  cardboard: std('#9c7748', { roughness: 0.9, metalness: 0 }),
  wood: std('#7a5c38', { roughness: 0.9, metalness: 0 }),
  rackUpright: std('#2b4a78', { metalness: 0.4 }),
  rackBeam: std('#b0601d', { metalness: 0.4 }),
  coverall: std('#3a4152', { roughness: 0.8, metalness: 0 }),
  vest: std('#7d8a2a', { roughness: 0.8, metalness: 0 }),
  skin: std('#b08a70', { roughness: 0.8, metalness: 0 }),
  helmet: std('#e6e6e6', { roughness: 0.4 }),
  spark: new THREE.MeshBasicMaterial({ color: '#ffb35c', toneMapped: false }),
  white: std('#e8e9ec', { roughness: 0.5 }),
  calTarget: std('#f2f2f2', { roughness: 0.7, metalness: 0 }),
  black: std('#101114', { roughness: 0.7 }),
  rubber: std('#121215', { roughness: 0.95, metalness: 0 }),
  curtain: new THREE.MeshBasicMaterial({ color: '#8b5cf6', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
  curtainLine: new THREE.MeshBasicMaterial({ color: '#b9a3ff', toneMapped: false }),
  agvLight: new THREE.MeshBasicMaterial({ color: '#a78bfa', toneMapped: false }),
}

export const CAR_PAINTS = ['#2e3a4e', '#b9bcc2', '#5a1d24', '#e2e3e6', '#1d1e22', '#36513f'].map((c) => std(c, { metalness: 0.55, roughness: 0.28 }))
export const CAR_RAW = std('#8d9199', { metalness: 0.75, roughness: 0.4 }) // body-in-white (unpainted)
export const CAR_GREY_PRIMER = std('#6f737a', { metalness: 0.2, roughness: 0.6 })

const cache = new Map()
export function box(w, h, d) {
  const k = `b${w}|${h}|${d}`
  if (!cache.has(k)) cache.set(k, new THREE.BoxGeometry(w, h, d))
  return cache.get(k)
}
export function cyl(rt, rb, h, seg = 20) {
  const k = `c${rt}|${rb}|${h}|${seg}`
  if (!cache.has(k)) cache.set(k, new THREE.CylinderGeometry(rt, rb, h, seg))
  return cache.get(k)
}
export function sphere(r, seg = 16) {
  const k = `s${r}|${seg}`
  if (!cache.has(k)) cache.set(k, new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)))
  return cache.get(k)
}
export function plane(w, h) {
  const k = `p${w}|${h}`
  if (!cache.has(k)) cache.set(k, new THREE.PlaneGeometry(w, h))
  return cache.get(k)
}

// ---------- Layout ----------
export const BAY = { w: 7, l: 17 }
export const HALL = { x0: -22, x1: 22, z0: -22.5, z1: 22.5, h: 10 }
export const OVERVIEW_CAMERA = { pos: [44, 44, 52], target: [1.5, 0, 2.5] }

export function linePlacement(index) {
  const row = index < 5 ? 0 : 1
  const col = index % 5
  return { x: -16 + col * 8, z: row === 0 ? -11 : 11, rot: row === 0 ? 0 : Math.PI, row }
}
export function lineCameraFocus(index) {
  const p = linePlacement(index)
  const target = [p.x, 0.8, p.z]
  const pos = [p.x + 13, 19, p.z + 21]
  return { pos, target }
}

// Painted floor marking ("LINE 05") as a canvas texture
const texCache = new Map()
export function floorTextTexture(text) {
  if (texCache.has(text)) return texCache.get(text)
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')
  g.clearRect(0, 0, 512, 128)
  g.fillStyle = 'rgba(235,235,240,0.55)'
  g.font = '600 84px Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 256, 68)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  texCache.set(text, t)
  return t
}

export const STATUS_COLORS = { green: '#1fff6b', yellow: '#ffc21a', red: '#ff2e3b', none: '#6e6e78' }
