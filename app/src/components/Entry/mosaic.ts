import * as THREE from 'three'
import { HOLE_C, LOGO } from '../../data/logoGeometry'
import { BASE } from './world'

/** The o87 logo, rebuilt as a LEGO mosaic: one brick per stud-sized cell of the artwork, studs facing the viewer. */
export type Mosaic = {
  cells: { x: number; y: number; c: THREE.Color }[]
  minX: number; maxX: number; maxY: number
  holeY: number          // height of the centre of the lower loop of the "8" (its x is 0)
  holeR: number          // radius that is clear all round, in studs
}

const CELL = 10, COVER = 0.35
/** Brick colours: the logo's neon blues and purples, snapped to a handful of plastic-looking shades. */
const PALETTE = ['#e6fbff', '#a6ecff', '#58d6ff', '#2aa8ee', '#6f86ff', '#8a5cff', '#b06cff', '#d6a2ff', '#4a2fd0'].map((h) => new THREE.Color(h))
/** The artwork draws the 7 as two outlines with a see-through middle; this outline (in logo pixels) makes it solid. */
const SEVEN: [number, number][] = [[1013, 303], [1310, 303], [1074, 706], [1055, 706], [1064, 678], [1008, 670], [1190, 379], [1027, 379]]
const inside = (x: number, y: number) => SEVEN.reduce((hit, [ax, ay], i) => {
  const [bx, by] = SEVEN[(i + 1) % SEVEN.length]
  return (ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay) ? !hit : hit
}, false)
const nearest = (r: number, g: number, b: number) => {
  let best = PALETTE[0], bd = 1e9
  for (const p of PALETTE) { const d = (p.r - r) ** 2 + (p.g - g) ** 2 + (p.b - b) ** 2; if (d < bd) { bd = d; best = p } }
  return best
}

export async function buildMosaic(): Promise<Mosaic> {
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('logo')); i.src = LOGO.src })
  const W = img.naturalWidth, H = img.naturalHeight
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const cx = cv.getContext('2d', { willReadFrequently: true })!
  cx.drawImage(img, 0, 0)
  const px = cx.getImageData(0, 0, W, H).data
  const cols = Math.floor(W / CELL), rows = Math.floor(H / CELL)
  const raw: { gx: number; gy: number; c: THREE.Color }[] = []
  const lin = new THREE.Color()
  for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
    let a = 0, r = 0, g = 0, b = 0
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const i = ((gy * CELL + y) * W + gx * CELL + x) * 4, al = px[i + 3]
      a += al; r += px[i] * al; g += px[i + 1] * al; b += px[i + 2] * al
    }
    if (a / (CELL * CELL * 255) < COVER) {
      const s = LOGO.w / W
      if (inside((gx + 0.5) * CELL * s, (gy + 0.5) * CELL * s)) raw.push({ gx, gy, c: PALETTE[6] })
      continue
    }
    lin.setRGB(r / a / 255, g / a / 255, b / a / 255, THREE.SRGBColorSpace)     // artwork colour, in linear light
    raw.push({ gx, gy, c: nearest(lin.r, lin.g, lin.b) })
  }
  let minGX = 1e9, maxGX = -1, maxGY = -1
  for (const c of raw) { minGX = Math.min(minGX, c.gx); maxGX = Math.max(maxGX, c.gx); maxGY = Math.max(maxGY, c.gy) }
  const k = W / LOGO.w                                       // the loop geometry is measured on a 1536px-wide drawing
  const hx = (HOLE_C.x * k) / CELL, hy = (HOLE_C.y * k) / CELL
  const cells = raw.map((c) => ({ x: c.gx + 0.5 - hx, y: BASE + (maxGY + 1 - (c.gy + 0.5)), c: c.c }))
  const holeY = BASE + (maxGY + 1 - hy)
  let holeR = 1e9
  for (const c of cells) holeR = Math.min(holeR, Math.hypot(c.x, c.y - holeY) - 0.5)
  return { cells, minX: minGX - hx, maxX: maxGX + 1 - hx, maxY: BASE + (maxGY + 1 - Math.min(...raw.map((c) => c.gy))), holeY, holeR }
}
