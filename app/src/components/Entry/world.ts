import * as THREE from 'three'

/* Shared layout of the opening scene. One unit is one LEGO stud. The logo stands at the origin facing +z (towards the
 * camera); the flying saucer has landed behind it, its ramp down towards the logo. */

export const LOGO_Z = 26                                // the logo stands this far in front of the ramp's foot, so the way up is clear
export const BASE = 40                                 // how high the logo floats above the ground
export const SAUCER = { cz: -172, R: 135, G: 30 }       // centre z, hull radius, height of the underside on its landing gear (high enough to run under)
export const FLOOR_Y = SAUCER.G + 9.5                   // the floor inside the ship, level with the door sill
export const RAMP = { sillZ: -37, footZ: 7 }           // the ramp runs from the door sill down to the ground
export const rampY = (z: number) => 0.4 + (FLOOR_Y - 0.4) * Math.min(1, Math.max(0, (RAMP.footZ - z) / (RAMP.footZ - RAMP.sillZ)))
export const PILOT = { z: -27, s: 1.15 }                          // where the pilot stands on the ramp

/** The desert under the black hole's glare, behind the ship: anyone standing in it, visitor or zombie, loses health. */
export const RADIATION = { x: -60, z: -365, r: 55 }
export const irradiated = (x: number, z: number) => Math.hypot(x - RADIATION.x, z - RADIATION.z) < RADIATION.r

/** Warm and cool colours of the world, all in one place so sky, fog and terrain agree. */
export const PAL = {
  fog: '#2a1a55',
  horizon: '#3a2368', low: '#241552', mid: '#120d3c', high: '#080626', zenith: '#010106',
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

/** 0 where the ground is level (landing zone, logo, ramp), 1 out in the wild. */
export function wildness(x: number, z: number) {
  const f1 = smoothstep(SAUCER.R + 14, SAUCER.R + 95, Math.hypot(x, z - SAUCER.cz))
  const zc = clamp(z, -60, 40)
  const f2 = smoothstep(70, 175, Math.hypot(x, z - zc))
  const lane = z > -20 && z < 640 ? smoothstep(90, 220, Math.abs(x)) : 1     // level ground for the long shot on tall screens
  return Math.min(f1, f2, lane)
}

export function terrain(x: number, z: number) {
  const w = wildness(x, z), far = Math.hypot(x, z)
  const near = smoothstep(120, 460, far) * 0.75 + 0.25
  const s = (x * 0.45 + z * 0.9) * 0.011 + fbm(x * 0.004 + 11, z * 0.004 + 7, 3) * 3.2
  const f = s - Math.floor(s), dune = f < 0.72 ? sm(f / 0.72) : 1 - sm((f - 0.72) / 0.28)     // long windward slope, short slip face
  let h = (dune - 0.4) * 22 * near + (fbm(x * 0.005 + 3, z * 0.005 + 9, 4) - 0.45) * 34 * near
  h *= w
  h += (fbm(x * 0.07, z * 0.07, 3) - 0.5) * 1.6 * smoothstep(0, 0.55, w)
  return h
}

export function terrainColor(x: number, z: number, h: number, out: THREE.Color) {
  const n = fbm(x * 0.02 + 40, z * 0.02 + 8, 3), n2 = vnoise(x * 0.35, z * 0.35)
  out.set('#d39253').lerp(TMP.set('#f0c27c'), clamp(n * 1.6 - 0.35))                             // sand, paler in drifts
  out.lerp(TMP.set('#f8d99c'), clamp((h - 3) / 18) * 0.6)                                        // sunlit crests
  out.lerp(TMP.set('#a5643f'), clamp(-h / 14) * 0.6 + clamp(0.45 - n) * 0.5)                     // shade in the troughs
  out.lerp(TMP.set('#9c4f38'), clamp((h - 30) / 20))                                             // red rock on the mesas
  out.multiplyScalar(0.92 + n2 * 0.16)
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
  const cols = ['#8a4a35', '#a0643f', '#b0764a', '#7a4030', '#c28a55', '#93553a']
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
