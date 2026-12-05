import * as THREE from 'three'
import { HH, R, TAU } from '../config'
import { STEP, N } from '../data/works'

/* All procedural: the forest, creek and sky are drawn to canvases at load, so no 8K image is shipped. */

type Ctx = CanvasRenderingContext2D
type Rnd = () => number
const mod = (a: number, n: number) => ((a % n) + n) % n
export const phi = (i: number) => i * STEP

export function mkrnd(seed: number): Rnd {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
}
function cv(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
export function tex(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const HUES = [190, 205, 175, 160, 55]   // cyan, blue, teal, sea-green, firefly yellow

function glows(g: Ctx, W: number, H: number, n: number, rnd: Rnd, rmax: number, a: number) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * H, r = 4 + rnd() * rmax, h = HUES[(rnd() * 5) | 0]
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, `hsla(${h},100%,82%,${a})`); gr.addColorStop(0.35, `hsla(${h},100%,60%,${a * 0.4})`); gr.addColorStop(1, `hsla(${h},100%,50%,0)`)
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2)
  }
}
function at(x: number, span: number, W: number, fn: (x: number) => void) { fn(x); if (x < span) fn(x + W); if (x > W - span) fn(x - W) }   // wrap across the 360° seam

// The wall is drawn in world units (y down, floor at HH), so shapes keep their proportions on the cylinder.
const U = TAU * R

function pine(g: Ctx, x0: number, base: number, h: number, w: number, color: string) {
  at(x0, w, U, (x) => {
    g.fillStyle = color; g.beginPath()
    for (let t = 0; t < 6; t++) {
      const top = base - h + t * h * 0.13, bw = w * (0.3 + t * 0.14)
      g.moveTo(x, top); g.lineTo(x + bw, top + h * 0.24); g.lineTo(x - bw, top + h * 0.24); g.closePath()
    }
    g.rect(x - w * 0.08, base - h * 0.2, w * 0.16, h * 0.2); g.fill()
  })
}
function snag(g: Ctx, x0: number, base: number, h: number, w: number, rnd: Rnd) {   // thin bare trunk
  const lean = (rnd() - 0.5) * 40
  const twigs = [0, 1, 2].map(() => [0.35 + rnd() * 0.5, (rnd() - 0.5) * 60, 15 + rnd() * 40])
  at(x0, 80, U, (x) => {
    g.fillStyle = '#030b14'; g.beginPath(); g.moveTo(x - w, base); g.lineTo(x + lean, base - h); g.lineTo(x + w, base); g.fill()
    g.strokeStyle = '#030b14'; g.lineWidth = Math.max(1.5, w * 0.35)
    for (const [t, dx, dy] of twigs) { const px = x + lean * t, py = base - h * t; g.beginPath(); g.moveTo(px, py); g.lineTo(px + dx, py - dy); g.stroke() }
  })
}
function darkTrunk(g: Ctx, x0: number, w: number) {   // near silhouette that frames the view
  at(x0, 160, U, (x) => {
    g.fillStyle = '#020810'; g.beginPath(); g.moveTo(x - w, HH); g.lineTo(x - w * 0.7, 200); g.lineTo(x - w * 0.2, 60); g.lineTo(x + w * 0.5, 190); g.lineTo(x + w * 0.9, HH); g.fill()
    g.strokeStyle = '#020810'; g.lineCap = 'round'
    g.lineWidth = 9; g.beginPath(); g.moveTo(x + w * 0.3, 200); g.lineTo(x + 130, 110); g.stroke()
    g.lineWidth = 6; g.beginPath(); g.moveTo(x - w * 0.6, 300); g.lineTo(x - 110, 235); g.stroke()
  })
}
function glowTree(g: Ctx, x0: number, base: number, h: number, rnd: Rnd) {   // the luminous bare tree
  const segs: number[][] = [], tips: number[][] = []
  const branch = (x: number, y: number, a: number, len: number, w: number, d: number) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len
    segs.push([x, y, ex, ey, w])
    if (!d) { tips.push([ex, ey]); return }
    branch(ex, ey, a - 0.3 - rnd() * 0.3, len * 0.68, w * 0.62, d - 1)
    branch(ex, ey, a + 0.3 + rnd() * 0.3, len * 0.68, w * 0.62, d - 1)
  }
  for (const [t, side] of [[0.38, 1], [0.5, -1], [0.64, -1], [0.74, 1]]) branch(0, -h * t, -Math.PI / 2 + side * (0.7 + rnd() * 0.25), h * 0.17, 6, 3)
  branch(0, -h * 0.82, -Math.PI / 2, h * 0.09, 6, 2)
  at(x0, h * 0.6, U, (x) => {
    g.save(); g.translate(x, base); g.lineCap = 'round'
    g.shadowColor = '#3ff2ff'; g.shadowBlur = 16
    g.fillStyle = '#b8fcff'; g.beginPath(); g.moveTo(-11, 0); g.lineTo(-5, -h * 0.84); g.lineTo(6, -h * 0.84); g.lineTo(10, 0); g.fill()
    g.strokeStyle = '#8af6ff'
    for (const [x1, y1, x2, y2, w] of segs) { g.lineWidth = Math.max(1.4, w); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke() }
    g.fillStyle = '#d8feff'; for (const [tx, ty] of tips) { g.beginPath(); g.arc(tx, ty, 2.8, 0, TAU); g.fill() }
    g.restore()
  })
}
function vines(g: Ctx, x0: number, rnd: Rnd) {   // hanging threads with glowing tips
  const v = Array.from({ length: 12 }, () => [(rnd() - 0.5) * 260, 90 + rnd() * 150, (rnd() - 0.5) * 8])
  at(x0, 140, U, (x) => {
    g.shadowColor = '#4dffb0'; g.shadowBlur = 6
    for (const [dx, len, bend] of v) {
      g.strokeStyle = 'rgba(60,210,170,.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + dx, 20); g.quadraticCurveTo(x + dx + bend, 20 + len / 2, x + dx, 20 + len); g.stroke()
      g.fillStyle = '#8dffc4'; g.beginPath(); g.arc(x + dx, 20 + len, 2.8, 0, TAU); g.fill()
    }
    g.shadowBlur = 0
  })
}
function sprig(g: Ctx, x0: number, base: number, s: number, color: string) {   // little fan of lit stems
  at(x0, s * 2, U, (x) => {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.6; g.shadowColor = color; g.shadowBlur = 6
    for (let k = -2; k <= 2; k++) {
      const ex = x + k * s * 0.42, ey = base - s * (1 - Math.abs(k) * 0.16)
      g.beginPath(); g.moveTo(x, base); g.lineTo(ex, ey); g.stroke(); g.beginPath(); g.arc(ex, ey, 2.4, 0, TAU); g.fill()
    }
    g.shadowBlur = 0
  })
}
function cap(g: Ctx, x0: number, y: number, r: number) {   // glowing bowl-shaped fungus
  at(x0, r * 2, U, (x) => {
    g.fillStyle = '#0d3b4c'; g.fillRect(x - 2, y, 4, HH - y)
    const gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, '#e4ffff'); gr.addColorStop(0.5, '#4fe9f2'); gr.addColorStop(1, '#1a8fb4')
    g.fillStyle = gr; g.shadowColor = '#4ff2ff'; g.shadowBlur = 14; g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI); g.fill(); g.shadowBlur = 0
    g.strokeStyle = 'rgba(8,70,100,.45)'; g.lineWidth = 1.2
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * r * 0.27, y + r * 0.5 * Math.cos(k * 0.42)); g.stroke() }
  })
}

/** 360° bioluminescent night forest wall: star sky, hazy pine ridges, bare trunks, glowing trees, vines and flora. */
export function wallTexture(): THREE.CanvasTexture {
  const W = 4096, H = 640, c = cv(W, H), g = c.getContext('2d')!, rnd = mkrnd(23)
  g.scale(W / U, H / HH)
  const sky = g.createLinearGradient(0, 0, 0, HH)
  sky.addColorStop(0, '#02070f'); sky.addColorStop(0.4, '#071526'); sky.addColorStop(0.7, '#12324a'); sky.addColorStop(0.86, '#0d2c40'); sky.addColorStop(1, '#02070d')
  g.fillStyle = sky; g.fillRect(0, 0, U, HH)
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * U, y = rnd() * HH * 0.68, r = 0.7 + rnd() * rnd() * 2.2
    g.fillStyle = rnd() < 0.08 ? `rgba(150,255,200,${0.4 + rnd() * 0.5})` : `rgba(195,222,255,${0.2 + rnd() * 0.7})`
    if (rnd() < 0.025) { g.fillRect(x - 5, y - 0.6, 10, 1.2); g.fillRect(x - 0.6, y - 5, 1.2, 10) } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
  }
  for (let i = 0; i < 220; i++) pine(g, (i / 220) * U + (rnd() - 0.5) * 40, HH * 0.9, 150 + rnd() * 100, 36 + rnd() * 18, '#12304a')   // far ridge
  const mist = g.createLinearGradient(0, HH * 0.58, 0, HH * 0.92); mist.addColorStop(0, 'rgba(40,120,160,0)'); mist.addColorStop(1, 'rgba(40,120,160,.5)')
  g.fillStyle = mist; g.fillRect(0, HH * 0.58, U, HH * 0.34)
  for (let i = 0; i < 170; i++) pine(g, (i / 170) * U + (rnd() - 0.5) * 50, HH * 0.94, 100 + rnd() * 120, 26 + rnd() * 18, '#0a1f33')  // near ridge
  for (let i = 0; i < 190; i++) snag(g, rnd() * U, HH * 0.96, 130 + rnd() * rnd() * 300, 2 + rnd() * 4, rnd)
  const floor = g.createLinearGradient(0, HH * 0.82, 0, HH); floor.addColorStop(0, 'rgba(2,8,14,0)'); floor.addColorStop(0.7, 'rgba(2,8,14,.95)')
  g.fillStyle = floor; g.fillRect(0, HH * 0.82, U, HH * 0.18)
  for (let i = 0; i < N; i++) {                                    // features stand in the gaps between paintings
    const gap = mod((Math.PI - (phi(i) + STEP / 2)) / TAU, 1) * U
    if (i % 2) { darkTrunk(g, gap, 30 + rnd() * 14); continue }
    vines(g, gap + (rnd() - 0.5) * 80, rnd)
    glowTree(g, gap, HH * 0.97, 430 + rnd() * 90, rnd)
  }
  const FLORA = ['#35e6f0', '#3f9dff', '#35e6f0', '#b6f55a']
  for (let i = 0; i < 260; i++) {                                  // flora grows in loose clumps
    const x = rnd() * U, y = HH * (0.87 + rnd() * 0.12), col = FLORA[(rnd() * 4) | 0]
    for (let k = (rnd() * 3) | 0; k >= 0; k--) sprig(g, x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 12, 8 + rnd() * 12, col)
  }
  for (let i = 0; i < 60; i++) cap(g, rnd() * U, HH * (0.9 + rnd() * 0.06), 10 + rnd() * rnd() * 36)
  return tex(c)
}

function river(g: Ctx, x: number, y: number, a: number, len: number, w: number, depth: number, rnd: Rnd) {   // glowing, branching creek
  const segs = Math.max(3, (len / 26) | 0), forks: number[][] = []
  let px = x, py = y, pa = a
  g.beginPath(); g.moveTo(x, y)
  for (let i = 0; i < segs; i++) {
    pa += (rnd() - 0.5) * 0.55; px += (Math.cos(pa) * len) / segs; py += (Math.sin(pa) * len) / segs; g.lineTo(px, py)
    if (depth > 0 && rnd() < 0.4) forks.push([px, py, pa + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), len * 0.55, w * 0.66, depth - 1])
  }
  g.lineCap = 'round'; g.lineJoin = 'round'
  g.strokeStyle = 'rgba(40,120,255,.28)'; g.lineWidth = w * 3.2; g.shadowColor = '#3a8bff'; g.shadowBlur = 20; g.stroke()
  g.strokeStyle = 'rgba(150,225,255,.95)'; g.lineWidth = Math.max(0.8, w * 0.7); g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0
  forks.forEach((f) => river(g, f[0], f[1], f[2], f[3], f[4], f[5], rnd))
}

/** Dark wet ground with the branching creek. RiverShader animates energy along it. */
export function floorTexture(): THREE.CanvasTexture {
  const S = 1024, c = cv(S, S), g = c.getContext('2d')!, rnd = mkrnd(7)
  const base = g.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, S / 2); base.addColorStop(0, '#07254f'); base.addColorStop(0.5, '#04142e'); base.addColorStop(1, '#020712')
  g.fillStyle = base; g.fillRect(0, 0, S, S)
  for (let k = 0; k < 9; k++) river(g, S / 2, S / 2, (k / 9) * TAU + rnd() * 0.3, 150 + rnd() * 120, 4.5 + rnd() * 2, 4, rnd)
  glows(g, S, S, 220, rnd, 16, 0.9)
  const edge = g.createRadialGradient(S / 2, S / 2, S * 0.36, S / 2, S / 2, S / 2); edge.addColorStop(0, 'rgba(8,60,90,0)'); edge.addColorStop(1, 'rgba(6,40,60,.85)')
  g.fillStyle = edge; g.fillRect(0, 0, S, S)
  return tex(c)
}

/** Open night sky with star trails wheeling round the pole and glowing canopies fringing the edge. */
export function ceilTexture(): THREE.CanvasTexture {
  const S = 1024, c = cv(S, S), g = c.getContext('2d')!, rnd = mkrnd(19), m = S / 2
  const bg = g.createRadialGradient(m, m, 10, m, m, m); bg.addColorStop(0, '#0a2d62'); bg.addColorStop(0.6, '#051a40'); bg.addColorStop(1, '#020716')
  g.fillStyle = bg; g.fillRect(0, 0, S, S)
  g.lineCap = 'round'
  for (let i = 0; i < 300; i++) {
    const rr = 30 + rnd() * 450, a0 = rnd() * TAU, len = 0.04 + rnd() * 0.3
    g.strokeStyle = `rgba(${(190 + rnd() * 60) | 0},${(220 + rnd() * 35) | 0},255,${0.25 + rnd() * 0.6})`; g.lineWidth = 0.8 + rnd() * 1.8
    g.beginPath(); g.arc(m, m, rr, a0, a0 + len); g.stroke()
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(220,240,255,${0.2 + rnd() * 0.6})`; g.fillRect(rnd() * S, rnd() * S, 1.4, 1.4) }
  const fr = g.createRadialGradient(m, m, S * 0.36, m, m, m); fr.addColorStop(0, 'rgba(2,6,16,0)'); fr.addColorStop(1, 'rgba(2,6,16,.96)')
  g.fillStyle = fr; g.fillRect(0, 0, S, S)
  g.shadowColor = 'rgba(110,220,255,.9)'; g.shadowBlur = 8
  for (let i = 0; i < 700; i++) { const an = rnd() * TAU, r2 = S * (0.37 + rnd() * 0.13); g.fillStyle = `hsla(${190 + rnd() * 30},100%,${62 + rnd() * 26}%,${0.4 + rnd() * 0.55})`; g.beginPath(); g.arc(m + Math.cos(an) * r2, m + Math.sin(an) * r2, 0.8 + rnd() * 2, 0, TAU); g.fill() }
  g.shadowBlur = 0
  return tex(c)
}

/* One horizon colour shared by the wall's top and bottom and the rims of floor and ceiling, so no edge shows. */
export const HAZE = '3,12,22'

/** Vertical fade laid over the wall: solid haze at both joins, clear through the middle. */
export function seamTexture(): THREE.CanvasTexture {
  const c = cv(4, 512), g = c.getContext('2d')!, gr = g.createLinearGradient(0, 0, 0, 512)
  const stops: [number, number][] = [[0, 1], [0.05, 0.97], [0.14, 0.7], [0.24, 0.3], [0.36, 0], [0.8, 0], [0.88, 0.2], [0.94, 0.55], [0.985, 0.95], [1, 1]]
  stops.forEach(([at, a]) => gr.addColorStop(at, `rgba(${HAZE},${a})`))
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512)
  return tex(c)
}

/** Soft round glow (halo / glow-ring). */
export function haloTexture(): THREE.CanvasTexture {
  const c = cv(256, 256), g = c.getContext('2d')!, gr = g.createRadialGradient(128, 128, 4, 128, 128, 128)
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256)
  return tex(c)
}

/** Horizontal mist band for the fog layers (soft vertical fade, drifting blotches). */
export function mistTexture(seed: number): THREE.CanvasTexture {
  const W = 1024, H = 256, c = cv(W, H), g = c.getContext('2d')!, rnd = mkrnd(seed)
  g.clearRect(0, 0, W, H)
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W, y = H * (0.25 + rnd() * 0.5), r = 50 + rnd() * 130
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(120,220,255,.34)'); gr.addColorStop(1, 'rgba(120,220,255,0)')
    g.fillStyle = gr; for (const dx of [-W, 0, W]) g.fillRect(x + dx - r, y - r, r * 2, r * 2)
  }
  const fade = g.createLinearGradient(0, 0, 0, H); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.35, 'rgba(0,0,0,0)'); fade.addColorStop(0.65, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)')
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, W, H)
  return tex(c, true)
}
