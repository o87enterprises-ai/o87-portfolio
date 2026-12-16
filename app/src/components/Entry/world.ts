import * as THREE from 'three'

/* Shared layout of the opening scene. One unit is one LEGO stud. The logo stands at the origin facing +z (towards the
 * camera); the flying saucer has landed behind it, its ramp down towards the logo. */

export const BASE = 3                                   // height of the logo's baseplate
export const SAUCER = { cz: -172, R: 135, G: 16 }       // centre z, hull radius, height of the underside on its landing gear
export const FLOOR_Y = SAUCER.G + 9.5                   // the floor inside the ship, level with the door sill
export const RAMP = { sillZ: -37, footZ: -8 }           // the ramp runs from the door sill down to the ground
export const rampY = (z: number) => 0.4 + (FLOOR_Y - 0.4) * Math.min(1, Math.max(0, (RAMP.footZ - z) / (RAMP.footZ - RAMP.sillZ)))
export const PILOT = { z: -27, s: 1.15 }                          // where the pilot stands on the ramp

/** Warm and cool colours of the world, all in one place so sky, fog and terrain agree. */
export const PAL = {
  fog: '#e59a86',
  horizon: '#f6b08f', low: '#ff8a5c', mid: '#c2407e', high: '#4a1a70', zenith: '#0a0524',
}

export function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

const hash = (x: number, y: number) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const sm = (t: number) => t * t * (3 - 2 * t)
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smoothstep = (a: number, b: number, x: number) => sm(clamp((x - a) / (b - a)))
export function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), u = sm(x - xi), v = sm(y - yi)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
function fbm(x: number, y: number, oct: number) { let a = 0.5, f = 1, s = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5 } return s }
function ridged(x: number, y: number, oct: number) { let a = 0.5, f = 1, s = 0; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(vnoise(x * f, y * f) * 2 - 1); s += a * n * n; f *= 2.1; a *= 0.5 } return s }

/** Impact craters, scattered outside the landing zone. */
type Crater = { x: number; z: number; r: number; depth: number }
const CRATERS: Crater[] = (() => {
  const r = rng(87), out: Crater[] = []
  for (let i = 0; i < 90 && out.length < 54; i++) {
    const ang = r() * Math.PI * 2, dist = 120 + Math.pow(r(), 0.8) * 1250
    const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist - 60
    const rad = 14 + Math.pow(r(), 1.6) * (40 + dist * 0.09)
    if (Math.hypot(x, z - SAUCER.cz) < SAUCER.R + rad + 30) continue
    if (Math.abs(x) < rad + 120 && z > -80 && z < 640 + rad) continue
    out.push({ x, z, r: rad, depth: rad * (0.22 + r() * 0.18) })
  }
  return out
})()

function craters(x: number, z: number) {
  let h = 0, bowl = 0
  for (const c of CRATERS) {
    const dx = x - c.x, dz = z - c.z
    if (Math.abs(dx) > c.r * 1.7 || Math.abs(dz) > c.r * 1.7) continue
    const d = Math.hypot(dx, dz) / (c.r * (1 + 0.16 * (vnoise(x * 0.05, z * 0.05) - 0.5)))     // ragged outline
    if (d < 1) { const b = 1 - sm(d); h -= c.depth * b; bowl = Math.max(bowl, b) }
    const t = (d - 1) / 0.24
    h += c.depth * 0.6 * Math.exp(-t * t) + c.depth * 0.18 * Math.exp(-Math.max(0, d - 1) * 1.4) * (d > 1 ? 1 : 0)
  }
  return { h, bowl }
}

/** 0 where the ground is level (landing zone, logo, ramp), 1 out in the wild. */
export function wildness(x: number, z: number) {
  const f1 = smoothstep(SAUCER.R + 14, SAUCER.R + 95, Math.hypot(x, z - SAUCER.cz))
  const zc = clamp(z, -60, 40)
  const f2 = smoothstep(70, 175, Math.hypot(x, z - zc))
  const lane = z > -20 && z < 640 ? smoothstep(90, 220, Math.abs(x)) : 1     // level ground for the long shot on tall screens
  return Math.min(f1, f2, lane)
}

export function terrain(x: number, z: number) {
  const w = wildness(x, z)
  const near = smoothstep(120, 460, Math.hypot(x, z)) * 0.8 + 0.2
  let h = (fbm(x * 0.006 + 11, z * 0.006 + 7, 5) - 0.45) * 70 * near
  h += (ridged(x * 0.011 + 3, z * 0.011 + 9, 4) - 0.32) * 26 * near
  h += craters(x, z).h
  h *= w
  h += (fbm(x * 0.07, z * 0.07, 3) - 0.5) * 2.4 * smoothstep(0, 0.55, w)
  return h
}

export function terrainColor(x: number, z: number, h: number, out: THREE.Color) {
  const { bowl } = craters(x, z)
  const n = fbm(x * 0.02 + 40, z * 0.02 + 8, 3), n2 = vnoise(x * 0.35, z * 0.35)
  out.set('#cf8f55').lerp(TMP.set('#eebd7c'), clamp(n * 1.5 - 0.3))                              // ochre dust, paler on the high ground
  out.lerp(TMP.set('#c45c86'), clamp((h - 6) / 24) * 0.8)                                         // mounds blush rose
  out.lerp(TMP.set('#6a3a8c'), clamp(0.5 - n) * 0.5)                                             // violet in the hollows
  out.lerp(TMP.set(n2 > 0.5 ? '#2c9aa0' : '#3a62a8'), clamp(bowl * 1.2) * 0.85)                  // mineral teal and cobalt on crater floors
  out.lerp(TMP.set('#f6dcae'), clamp((h * 0.5) / 12) * 0.2 * n2)
  out.multiplyScalar(0.9 + n2 * 0.2)
  return out
}
const TMP = new THREE.Color()

/** Polar grid: fine near the logo, coarse out at the horizon. Flat-shaded so the ground looks broken and ragged. */
export function buildTerrain(rings: number, segs: number) {
  const r0 = 5, rMax = 2200
  const ring = (i: number) => (i === 0 ? 0 : r0 * Math.pow(rMax / r0, (i - 1) / (rings - 1)))
  const hs = new Float32Array((rings + 1) * (segs + 1)), px = new Float32Array(hs.length), pz = new Float32Array(hs.length)
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) {
    const r = ring(i), a = (j % segs) / segs * Math.PI * 2, k = i * (segs + 1) + j
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    px[k] = x; pz[k] = z; hs[k] = terrain(x, z)
  }
  const tris = rings * segs * 2, pos = new Float32Array(tris * 9), col = new Float32Array(tris * 9)
  const c = new THREE.Color(); let o = 0
  const put = (k: number) => {
    pos[o] = px[k]; pos[o + 1] = hs[k]; pos[o + 2] = pz[k]
    terrainColor(px[k], pz[k], hs[k], c); col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; o += 3
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, b = a + segs + 1       // a: inner, b: outer
    put(a); put(b + 1); put(b)                           // counter-clockwise seen from above
    put(a); put(a + 1); put(b + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  const n = g.getAttribute('normal')
  let up = 0; for (let i = 1; i < n.count; i += 3) up += n.getY(i)
  if (up < 0) {                                          // wound the wrong way round: flip it
    for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; const u = col[i + 3 + k]; col[i + 3 + k] = col[i + 6 + k]; col[i + 6 + k] = u }
    g.computeVertexNormals()
  }
  return g
}

/** Scattered boulders: position, size, colour. Kept clear of the landing zone. */
export function boulders(count: number) {
  const r = rng(9), out: { x: number; y: number; z: number; s: number; rot: number; c: string }[] = []
  const cols = ['#6b3d5c', '#8a4f4f', '#a0643f', '#4d3a6e', '#b0764a', '#5a4a86']
  for (let tries = 0; tries < count * 6 && out.length < count; tries++) {
    const ang = r() * Math.PI * 2, dist = 28 + Math.pow(r(), 1.5) * 1150
    const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist - 40
    if (Math.hypot(x, z - SAUCER.cz) < SAUCER.R + 8) continue
    if (Math.abs(x) < 30 && z > -75 && z < 70) continue
    if (Math.abs(x) < 70 && z > -12 && z < 12) continue
    const s = 0.8 + Math.pow(r(), 3) * (3 + dist * 0.012) * 2
    out.push({ x, y: terrain(x, z), z, s, rot: r() * 6.28, c: cols[Math.floor(r() * cols.length)] })
  }
  return out
}
