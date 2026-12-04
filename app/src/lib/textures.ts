import * as THREE from 'three'
import { HH, PY, TAU } from '../config'
import { STEP, N } from '../data/works'

/* All procedural: the forest, creek and sky are drawn to canvases at load, so no 8K image is shipped.
   Drop a real photo at assets/bioforest.webp later and BioluminescentForest will use it instead. */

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

type TreeOpts = { rnd: Rnd; rgb: string; haze: boolean; glow: number; dots: number; cw: number }
function tree(g: Ctx, W: number, x0: number, base: number, h: number, tw: number, o: TreeOpts) {   // a giant glowing umbrella tree
  const cy = base - h * 0.86, cw = o.cw
  at(x0, cw, W, (x) => {
    g.fillStyle = `rgb(${o.rgb})`; g.beginPath()
    g.moveTo(x - tw * 0.8, base); g.quadraticCurveTo(x - tw * 0.45, base - h * 0.45, x - tw * 0.22, cy + h * 0.08); g.lineTo(x + tw * 0.22, cy + h * 0.08)
    g.quadraticCurveTo(x + tw * 0.45, base - h * 0.45, x + tw * 0.8, base); g.closePath(); g.fill()
    if (!o.haze) { g.strokeStyle = 'rgba(90,210,255,.4)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + tw * 0.8, base); g.quadraticCurveTo(x + tw * 0.45, base - h * 0.45, x + tw * 0.22, cy + h * 0.08); g.stroke() }
    const gr = g.createRadialGradient(x, cy, 4, x, cy, cw)
    gr.addColorStop(0, `rgba(110,210,255,${o.glow * 0.5})`); gr.addColorStop(0.6, `rgba(40,120,230,${o.glow * 0.22})`); gr.addColorStop(1, 'rgba(20,80,200,0)')
    g.save(); g.translate(x, cy); g.scale(1, 0.42); g.translate(-x, -cy); g.fillStyle = gr; g.fillRect(x - cw, cy - cw, cw * 2, cw * 2); g.restore()
    g.strokeStyle = `rgba(${o.rgb},1)`; g.lineWidth = Math.max(1.5, tw * 0.12)
    for (let b = 0; b < 5; b++) { const bx = x + (b - 2) * cw * 0.38; g.beginPath(); g.moveTo(x, cy + h * 0.1); g.quadraticCurveTo(x + (b - 2) * cw * 0.15, cy + h * 0.02, bx, cy - 6 + Math.abs(b - 2) * 6); g.stroke() }
    g.shadowColor = 'rgba(110,220,255,.9)'; g.shadowBlur = 7
    for (let d = 0; d < o.dots; d++) {
      const an = o.rnd() * TAU, rr = Math.sqrt(o.rnd()), px = x + Math.cos(an) * rr * cw, py = cy + Math.sin(an) * rr * cw * 0.3 - Math.abs(Math.cos(an)) * 4 * (1 - rr)
      g.fillStyle = `hsla(${195 + o.rnd() * 25},100%,${62 + o.rnd() * 28}%,${o.glow * (0.5 + o.rnd() * 0.5)})`; g.beginPath(); g.arc(px, py, 0.8 + o.rnd() * 2.2, 0, TAU); g.fill()
    }
    g.shadowBlur = 0
  })
}
function mushroom(g: Ctx, W: number, x0: number, base: number, size: number, h: number) {
  at(x0, size * 2, W, (x) => {
    const sh = size * (0.9 + (0.8 * h) % 1), sw = Math.max(2, size * 0.16)
    g.fillStyle = 'rgba(30,70,100,.9)'; g.fillRect(x - sw / 2, base - sh, sw, sh)
    const gr = g.createRadialGradient(x, base - sh, 1, x, base - sh, size * 1.8); gr.addColorStop(0, `hsla(${h},100%,70%,.55)`); gr.addColorStop(1, `hsla(${h},100%,60%,0)`)
    g.fillStyle = gr; g.fillRect(x - size * 1.8, base - sh - size * 1.8, size * 3.6, size * 3.6)
    const cg = g.createLinearGradient(0, base - sh - size * 0.6, 0, base - sh); cg.addColorStop(0, `hsla(${h},100%,86%,.98)`); cg.addColorStop(1, `hsla(${h},100%,58%,.9)`)
    g.shadowColor = `hsl(${h},100%,65%)`; g.shadowBlur = 10; g.fillStyle = cg; g.beginPath(); g.ellipse(x, base - sh, size, size * 0.55, 0, Math.PI, 0); g.fill(); g.shadowBlur = 0
  })
}
function bud(g: Ctx, W: number, x0: number, base: number, hgt: number) {
  at(x0, 20, W, (x) => {
    g.strokeStyle = 'rgba(150,220,90,.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + hgt * 0.15, base - hgt * 0.5, x + hgt * 0.05, base - hgt); g.stroke()
    g.shadowColor = '#ffe85c'; g.shadowBlur = 12; g.fillStyle = 'rgba(255,235,110,.95)'; g.beginPath(); g.ellipse(x + hgt * 0.05, base - hgt - 5, 3.4, 7.5, 0, 0, TAU); g.fill(); g.shadowBlur = 0
  })
}

/** 360° night forest wall: star sky, layered glowing umbrella trees, mushrooms, buds, mist. */
export function wallTexture(): THREE.CanvasTexture {
  const W = 4096, H = 640, c = cv(W, H), g = c.getContext('2d')!, rnd = mkrnd(23)
  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#020716'); sky.addColorStop(0.35, '#05204a'); sky.addColorStop(0.65, '#0a4160'); sky.addColorStop(0.82, '#082a3c'); sky.addColorStop(1, '#020a12')
  g.fillStyle = sky; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(210,235,255,${0.25 + rnd() * 0.6})`; g.fillRect(rnd() * W, rnd() * H * 0.5, 1 + +(rnd() > 0.9), 1 + +(rnd() > 0.9)) }
  const haze = (a: number, y0: number) => { const m = g.createLinearGradient(0, y0, 0, H); m.addColorStop(0, 'rgba(10,80,120,0)'); m.addColorStop(0.5, `rgba(14,95,135,${a})`); m.addColorStop(1, `rgba(8,50,80,${a * 0.6})`); g.fillStyle = m; g.fillRect(0, y0, W, H - y0) }
  for (let i = 0; i < 34; i++) tree(g, W, rnd() * W, H * 0.66, 90 + rnd() * 90, 7 + rnd() * 5, { rnd, rgb: '8,34,66', haze: true, glow: 0.3, dots: 70, cw: 50 + rnd() * 50 })        // far
  haze(0.55, H * 0.3)
  for (let i = 0; i < 20; i++) tree(g, W, rnd() * W, H * 0.76, 170 + rnd() * 130, 12 + rnd() * 8, { rnd, rgb: '5,22,48', haze: true, glow: 0.55, dots: 110, cw: 80 + rnd() * 70 })   // middle
  haze(0.4, H * 0.3)
  for (let i = 0; i < N; i++) {                                    // near giants stand in the gaps between paintings
    const gap = mod((Math.PI - (phi(i) + STEP / 2)) / TAU, 1) * W + (rnd() - 0.5) * 16
    tree(g, W, gap, H * 0.94, 430 + rnd() * 120, 24 + rnd() * 10, { rnd, rgb: '2,9,22', haze: false, glow: 1, dots: 260, cw: 120 + rnd() * 60 })
  }
  const pcy = H * (1 - PY / HH)
  for (let k = 0; k < N; k++) {                                    // soft pale arch of light behind every painting
    const cx = mod((Math.PI - phi(k)) / TAU, 1) * W, aw = 140, ah = 200
    g.save(); g.globalCompositeOperation = 'lighter'; g.shadowColor = 'rgba(160,230,255,.9)'; g.shadowBlur = 55; g.fillStyle = 'rgba(120,200,255,.08)'
    g.beginPath(); g.moveTo(cx - aw, pcy + ah); g.lineTo(cx - aw, pcy - ah + aw); g.arc(cx, pcy - ah + aw, aw, Math.PI, 0); g.lineTo(cx + aw, pcy + ah); g.closePath(); g.fill(); g.restore()
  }
  haze(0.5, H * 0.72)
  for (let i = 0; i < 150; i++) mushroom(g, W, rnd() * W, H * (0.9 + rnd() * 0.09), 7 + rnd() * rnd() * 34, rnd() < 0.8 ? 170 + rnd() * 30 : 55)
  for (let i = 0; i < 90; i++) bud(g, W, rnd() * W, H * (0.93 + rnd() * 0.06), 30 + rnd() * 70)
  glows(g, W, H, 260, rnd, 20, 0.9)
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
