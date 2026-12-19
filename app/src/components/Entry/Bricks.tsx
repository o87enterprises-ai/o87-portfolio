import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FLOOR_Y, PILOT, RAMP, SAUCER, boulders, rampY, terrain, terrainColor } from './world'

/* Everything in the opening scene that is built from bricks: the ground, rocks, saucer shell, ramp, landing legs and
 * the pilot waiting on the ramp. */

const { cz, R, G } = SAUCER

export type Brick = { x: number; y: number; z: number; sx: number; sy: number; sz: number; c: THREE.Color | string; stud?: boolean; ry?: number }

/** One instanced box per brick, plus one instanced stud on top of those that show it. */
function build(list: Brick[], rough = 0.34) {
  const g = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0.06 })
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length)
  const studded = list.filter((b) => b.stud)
  const studs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 1, 8), mat, studded.length)
  const d = new THREE.Object3D(), c = new THREE.Color()
  list.forEach((b, i) => {
    d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.ry ?? 0, 0); d.scale.set(b.sx, b.sy, b.sz); d.updateMatrix()
    boxes.setMatrixAt(i, d.matrix); boxes.setColorAt(i, c.set(b.c))
  })
  studded.forEach((b, i) => {
    const s = Math.min(b.sx, b.sz), h = s * 0.16
    d.position.set(b.x, b.y + b.sy / 2 + h / 2, b.z); d.rotation.set(0, b.ry ?? 0, 0); d.scale.set(s, h, s); d.updateMatrix()
    studs.setMatrixAt(i, d.matrix); studs.setColorAt(i, c.set(b.c))
  })
  boxes.frustumCulled = false; studs.frustumCulled = false
  g.add(boxes, studs)
  return g
}

/* ───────── ground and rocks ───────── */

export function BrickGround({ low }: { low: boolean }) {
  const obj = useMemo(() => {
    const cell = low ? 9 : 6, step = 2, depth = 26, list: Brick[] = [], c = new THREE.Color()
    for (let x = -400; x <= 400; x += cell) for (let z = -480; z <= 620; z += cell) {
      const h = terrain(x, z), top = Math.floor(h / step + 0.5) * step - cell * 0.16
      terrainColor(x, z, h, c)
      list.push({ x, y: top - depth / 2, z, sx: cell - 0.18, sy: depth, sz: cell - 0.18, c: c.clone(), stud: true })
    }
    for (const b of boulders(low ? 140 : 300)) {                 // boulders: a small stack of bricks
      const s = Math.max(2.4, b.s * 1.3)
      list.push({ x: b.x, y: b.y + s * 0.25, z: b.z, sx: s * 1.5, sy: s * 0.6, sz: s, c: b.c, ry: b.rot, stud: true })
      list.push({ x: b.x, y: b.y + s * 0.85, z: b.z, sx: s * 0.8, sy: s * 0.6, sz: s * 0.8, c: b.c, ry: b.rot, stud: true })
    }
    return build(list, 0.55)
  }, [low, open])
  return <primitive object={obj} />
}

/* ───────── the saucer shell ───────── */

const LOWER: [number, number][] = [[0, 0], [14, 0.3], [34, 1.2], [62, 3.0], [92, 5.6], [116, 8.4], [130, 9.8], [135, 13]]
const UPPER: [number, number][] = [[0, 46.6], [8, 45.8], [18, 43.6], [28, 40.2], [35, 36.2], [40, 32.8], [58, 31.8], [88, 30.2], [112, 28.4], [130, 26.0], [135, 21]]
const along = (p: [number, number][], r: number) => {
  for (let i = 1; i < p.length; i++) if (r <= p[i][0]) return p[i - 1][1] + ((r - p[i - 1][0]) / (p[i][0] - p[i - 1][0])) * (p[i][1] - p[i - 1][1])
  return p[p.length - 1][1]
}

function shade(r: number, y: number, top: boolean) {
  if (y > 33.6) return '#62e6d6'                                  // dome
  if (r > 126 && y > 13 && y < 21) return '#ff5fd2'               // rim band
  if (!top) return r > 90 ? '#b7aadf' : '#7a6fae'
  if (r > 64 && r < 76) return '#35c9b8'
  if (r > 98 && r < 106) return '#7f6fc0'
  return '#c3b9e8'
}

export function BrickHull({ low, open = false }: { low: boolean; open?: boolean }) {
  const obj = useMemo(() => {
    const B = low ? 6.5 : 5, H = 3.2, list: Brick[] = [], n = Math.ceil(R / B)
    for (let ix = -n; ix <= n; ix++) for (let iz = -n; iz <= n; iz++) {
      const x = ix * B, z = iz * B, r = Math.hypot(x, z)
      if (r > R) continue
      const out = r + B, edge = out > R
      const kt = Math.round(along(UPPER, r) / H), kb = Math.round(along(LOWER, r) / H)
      const topTo = edge ? kb : Math.min(kt, Math.round(along(UPPER, out) / H) + 1)   // fill the step down to the next column out
      const botTo = edge ? kt : Math.max(kb, Math.round(along(LOWER, out) / H) - 1)
      const ks = new Set<number>()
      for (let k = Math.max(kb, topTo); k <= kt; k++) ks.add(k)
      for (let k = kb; k <= Math.min(kt, botTo); k++) ks.add(k)
      const pillar = Math.abs(((Math.atan2(x, z) * 180) / Math.PI + 375) % 30 - 15) < 3
      for (const k of ks) {
        const y = k * H
        if (open && !pillar && r > R - 24 && G + y > FLOOR_Y - 2.5 && G + y < G + 27) continue   // doorways all round
        if (z > 0 && r > R - 24 && Math.abs(x) < 14 + B / 2 && G + y > FLOOR_Y - 2.5 && G + y < G + 27) continue   // doorway
        list.push({ x, y: G + y, z: cz + z, sx: B - 0.16, sy: H - 0.14, sz: B - 0.16, c: shade(r, y, y > 17), stud: k === kt })
      }
    }
    return build(list)
  }, [low])
  return <primitive object={obj} />
}

/** A landing leg: bricks stepped from the belly out to the foot. */
export function BrickLeg({ a, b }: { a: THREE.Vector3; b: THREE.Vector3 }) {
  const obj = useMemo(() => {
    const n = 7, list: Brick[] = [], p = new THREE.Vector3(), h = Math.abs(a.y - b.y) / n
    for (let i = 0; i <= n; i++) {
      p.copy(a).lerp(b, i / n)
      list.push({ x: p.x, y: p.y, z: p.z, sx: 7, sy: h + 1, sz: 7, c: i % 2 ? '#cfc6f0' : '#5a4d8a', stud: true })
    }
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) list.push({ x: b.x + x * 6, y: 1, z: b.z + z * 6, sx: 5.8, sy: 2, sz: 5.8, c: '#6a5aa0', stud: true })
    return build(list)
  }, [a, b])
  return <primitive object={obj} />
}

/* ───────── ramp ───────── */

export function BrickRamp() {
  const obj = useMemo(() => {
    const n = 16, d = (RAMP.footZ - RAMP.sillZ) / n, list: Brick[] = []
    for (let i = 0; i < n; i++) {
      const z = RAMP.sillZ + (i + 0.5) * d, top = rampY(z)
      for (let x = -10; x <= 10; x += 4) list.push({ x, y: top - 1.2, z, sx: 3.86, sy: 2.4, sz: d - 0.1, c: i % 2 ? '#4a3f86' : '#3a3068' })
      for (const x of [-11.6, 11.6]) list.push({ x, y: top + 0.2, z, sx: 1.4, sy: 1.4, sz: d - 0.2, c: '#46f0ff', stud: true })
    }
    return build(list, 0.45)
  }, [])
  return <primitive object={obj} />
}

/* ───────── the pilot ───────── */

const SKIN = '#7a4a2c', LIP = '#8d4f3c', SUIT = '#1f3f8f', YOKE = '#e8a21c', DARK = '#141022', BOOT = '#1b1830'
const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, stud = false): Brick => ({ x, y, z, sx, sy, sz, c, stud })

/** A broad, bald brick-built pilot in a plain jumpsuit, standing astride the ramp and waving the visitor in. Feet at y 0;
 * the gap between the legs is wide enough for the camera. */
export function Pilot() {
  const body = useMemo(() => {
    const list: Brick[] = []
    for (const s of [-1, 1]) {
      list.push(box(s * 5.6, 1.5, 0.8, 5.4, 3, 7, BOOT, true))          // boots
      list.push(box(s * 5.4, 6.5, 0, 4.6, 7, 4.8, SUIT))                // shins
      list.push(box(s * 4.8, 14, 0, 5.4, 8, 5.4, SUIT))                 // thighs
      list.push(box(s * 5.4, 9.6, 0, 5.2, 1.4, 5.4, YOKE))              // boot cuffs
      list.push(box(s * 5.2, 10.8, 2.9, 3.2, 3, 0.8, DARK, true))       // knee pads
      list.push(box(s * 7.6, 14, 0, 0.5, 8.2, 2, YOKE))                 // leg stripes
      list.push(box(s * 3.4, 29.6, 2.9, 6.4, 4.6, 1.4, SUIT))           // chest
      list.push(box(s * 8.6, 32, 0, 4.6, 4.2, 6, YOKE, true))           // shoulders
    }
    list.push(box(0, 19.4, 0, 15, 3, 6, SUIT))                        // hips
    list.push(box(0, 21.6, 0, 11.4, 1.6, 6.2, DARK))                    // belt
    list.push(box(0, 21.6, 3.3, 2.6, 1.8, 0.6, YOKE))
    list.push(box(0, 24.2, 0, 10.6, 3.8, 5.4, SUIT))                    // waist
    list.push(box(0, 28.8, 0, 14.6, 5.6, 5.8, SUIT))                    // ribs
    list.push(box(0, 33, 0, 14, 2.8, 5.8, YOKE, true))                  // yoke
    list.push(box(0, 29, 3, 0.4, 5.4, 1.5, DARK))                       // zip
    list.push(box(0, 35.4, 0, 4.6, 2.2, 4.2, SKIN))                     // neck
    // the resting arm
    list.push(box(-11.8, 28, 0, 4.4, 7, 4.6, SUIT), box(-12.4, 21.6, 0.4, 3.8, 6.2, 4, SKIN), box(-12.6, 17.2, 0.6, 3.6, 3, 3.6, SKIN))
    return build(list, 0.3)
  }, [])

  const head = useMemo(() => {
    const g = new THREE.Group()
    const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.28 })
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m }
    const flat = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })
    add(new THREE.CylinderGeometry(3.7, 3.4, 4.6, 16), skin, 0, 2.3, 0)
    add(new THREE.SphereGeometry(3.7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), skin, 0, 4.6, 0)     // bald crown
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.8, 1.7, 1.2), skin, s * 3.8, 3, 0)                              // ears
      add(new THREE.BoxGeometry(1.2, 0.8, 0.5), flat('#ffffff'), s * 1.35, 3.9, 3.55)
      add(new THREE.BoxGeometry(0.6, 0.7, 0.5), flat(DARK), s * 1.35, 3.9, 3.75)
      add(new THREE.BoxGeometry(1.8, 0.45, 0.6), flat(DARK), s * 1.4, 4.85, 3.55)                  // brows
    }
    add(new THREE.BoxGeometry(1.2, 1.2, 1), skin, 0, 2.9, 3.7)                                    // nose
    add(new THREE.BoxGeometry(3.6, 1.3, 0.6), flat(DARK), 0, 1.4, 3.4)                            // trimmed beard
    add(new THREE.BoxGeometry(2.4, 0.55, 0.3), flat('#ffffff'), 0, 1.65, 3.75)                    // smile
    add(new THREE.BoxGeometry(2.6, 0.35, 0.3), flat(LIP), 0, 1.2, 3.75)
    return g
  }, [])

  // the waving arm: upper arm held out, forearm swinging from the elbow
  const upper = useMemo(() => build([box(3.2, 0, 0, 7.4, 4.6, 4.8, SUIT, true)], 0.3), [])
  const fore = useMemo(() => build([box(0, 3.4, 0, 4, 6.8, 4.2, SKIN), box(0, 8.6, 0, 4.4, 3.6, 2.6, SKIN, true), box(-2.8, 7.8, 0, 1.4, 2, 2.2, SKIN)], 0.3), [])
  const elbow = useRef<THREE.Group>(null), face = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (elbow.current) elbow.current.rotation.z = -0.15 + Math.sin(t * 4.2) * 0.42
    if (face.current) face.current.rotation.z = Math.sin(t * 2.1) * 0.05
  })

  return (
    <group position={[0, rampY(PILOT.z), PILOT.z]} scale={PILOT.s}>
      <primitive object={body} />
      <group ref={face} position={[0, 36.2, 0]}><primitive object={head} /></group>
      <group position={[9.4, 31.6, 0]} rotation={[0, 0, 0.28]}>
        <primitive object={upper} />
        <group position={[6.4, 0.6, 0]} rotation={[0, 0, -0.28]}>
          <group ref={elbow}><primitive object={fore} /></group>
        </group>
      </group>
      <pointLight position={[0, 34, 16]} color="#ffd9b0" intensity={220} distance={70} decay={1.3} />
    </group>
  )
}
