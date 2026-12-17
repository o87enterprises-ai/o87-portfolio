import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'

/* Real brick models hanging in the sky: a Gargantua-style black hole (shadow, photon ring, lensed arcs, tilted disk) and two planets. */

const B = 5                                             // one black-hole brick, in world studs (small, so it reads as detail)
const PB = 8                                            // one planet brick
const N = 18                                            // black hole radius in bricks
type Cell = { x: number; y: number; z: number; c: string }

/**
 * Bricks with a stud each, facing `face`. Unlit ones keep their own colour, for things that glow or swallow light.
 * `backdrop` bricks are painted over the sky before anything else, in draw order `backdrop`, and never hide the land: they sit behind everything.
 */
function bricks(cells: Cell[], face: 'y' | 'z', lit: boolean, size = B, backdrop?: number) {
  const mat = lit ? new THREE.MeshStandardMaterial({ roughness: 0.35, fog: false }) : new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })
  if (backdrop !== undefined) mat.depthWrite = false
  const stud = new THREE.CylinderGeometry(size * 0.3, size * 0.3, size * 0.24, 10)
  if (face === 'z') stud.rotateX(Math.PI / 2)
  const box = new THREE.InstancedMesh(new THREE.BoxGeometry(size * 0.92, size * 0.92, size * 0.92), mat, cells.length)
  const studs = new THREE.InstancedMesh(stud, mat, cells.length)
  const d = new THREE.Object3D(), c = new THREE.Color()
  cells.forEach((p, i) => {
    d.position.set(p.x * size, p.y * size, p.z * size); d.updateMatrix(); box.setMatrixAt(i, d.matrix); box.setColorAt(i, c.set(p.c))
    d.position[face] += size * 0.56; d.updateMatrix(); studs.setMatrixAt(i, d.matrix); studs.setColorAt(i, c.multiplyScalar(1.25))
  })
  if (backdrop !== undefined) { box.renderOrder = backdrop; studs.renderOrder = backdrop; box.frustumCulled = studs.frustumCulled = false }
  return new THREE.Group().add(box, studs)
}

/** The shell of a ball, n bricks in radius. */
function ball(n: number, colour: (x: number, y: number, z: number) => string) {
  const out: Cell[] = []
  for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) {
    const r = Math.hypot(x, y, z)
    if (r <= n + 0.4 && r > n - 1) out.push({ x, y, z, c: colour(x, y, z) })
  }
  return out
}

/** A flat ring in the x/z plane. */
function ring(r0: number, r1: number, colour: (r: number, a: number) => string) {
  const out: Cell[] = []
  const m = Math.ceil(r1)
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) {
    const r = Math.hypot(i, j)
    if (r >= r0 && r <= r1) out.push({ x: i, y: 0, z: j, c: colour(r, Math.atan2(j, i)) })
  }
  return out
}

/** Cells in the camera-facing (x/y) plane, kept where `keep(r, angle)` returns a colour. */
function facing(rMax: number, z: number, keep: (r: number, a: number) => string | null) {
  const out: Cell[] = []
  const m = Math.ceil(rMax)
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) {
    const c = keep(Math.hypot(i, j), Math.atan2(j, i))
    if (c) out.push({ x: i, y: j, z, c })
  }
  return out
}

const pick = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length]
const shade = (hex: string, f: number) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString()
const FIRE = ['#fffdf0', '#fff1b0', '#ffd966', '#ffb02e', '#ff8a1f', '#e0571a', '#a8340f', '#5a1a0a']
const fire = (t: number, jitter = 0) => FIRE[Math.max(0, Math.min(FIRE.length - 1, Math.floor(t * FIRE.length + jitter)))]

/** Soft round light, for glare. */
function glowTexture(stops: [number, string][]) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128
  const g = cv.getContext('2d')!, grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  stops.forEach(([o, c]) => grad.addColorStop(o, c))
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(cv)
}

function glare(tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, opacity: number) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity }))
  s.scale.set(w, h, 1); s.position.set(x, y, z); s.renderOrder = 5
  return s
}

/* Draw order of the backdrop (the sky itself is -10). With no depth writes, order alone puts the far half of the disk
 * behind the shadow and the near half in front of it, and the land always paints over all of it. */
const BACK = -9, SHADOW = -8, FRONT = -7

/** The black hole alone (about 190 studs across with its lensing), centred on the origin and facing +z. Also the wormhole in the cockpit. */
export function BlackHole() {
  const m = useMemo(() => {
    // the shadow: near-black with the faintest violet
    const hole = bricks(ball(N, (x, y, z) => pick(['#030108', '#06020d', '#020106'], x + y * 2 + z * 3)), 'z', false, B, SHADOW)
    // photon ring: a thin, near-white circle hugging the shadow
    const photon = bricks(facing(N + 2.2, -1, (r, a) => (r >= N + 0.7 && r <= N + 2.2 ? (a > 0 ? '#fffdf0' : '#ffe9a8') : null)), 'z', false, B, BACK)
    // lensed far side of the disk, bent up over the top, and the near side bent under the bottom
    const arcs = bricks(facing(N + 12, -1, (r, a) => {
      const s = Math.sin(a)
      if (r < N + 2.2) return null
      const reach = s > 0 ? 2.5 + 8.5 * Math.pow(s, 1.4) : 1 + 3.5 * Math.pow(-s, 1.4)
      if (r > N + 2.2 + reach) return null
      const t = (r - N - 2.2) / reach
      return shade(fire(0.04 + t * 0.7, Math.sin(a * 9 + r) * 0.5), 0.55 + 0.45 * Math.cos(a - 2.6))
    }), 'z', false, B, BACK)
    // the disk: hot white inside, rust outside, brighter on the side swinging towards us; far half and near half drawn either side of the shadow
    const cells = ring(N + 3.5, N * 2.1, (r, a) => shade(fire((r - N - 3.5) / (N * 1.1 - 3.5), Math.sin(a * 5 + r * 1.3) * 0.7), 0.4 + 0.6 * (0.5 + 0.5 * Math.cos(a - 2.6))))
    const diskBack = bricks(cells.filter((c) => c.z < 0), 'y', false, B, BACK)
    const diskFront = bricks(cells.filter((c) => c.z >= 0), 'y', false, B, FRONT)

    // glare on the front-facing side of the disk: a hot spot, a long horizontal streak and a faint cross flare
    const spotTex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,240,200,0.95)'], [0.4, 'rgba(255,170,70,0.35)'], [1, 'rgba(255,120,30,0)']])
    const streakTex = glowTexture([[0, 'rgba(255,248,225,1)'], [0.25, 'rgba(255,200,120,0.55)'], [1, 'rgba(255,140,60,0)']])
    const sx = -N * B * 0.9, sy = -N * B * 0.1, sz = N * B * 1.7
    const spot = glare(spotTex, 260, 260, sx, sy, sz, 1)
    const streak = glare(streakTex, 950, 12, sx, sy, sz, 0.7)
    const streak2 = glare(streakTex, 380, 4, sx, sy, sz, 0.9)
    const flare = glare(streakTex, 18, 340, sx, sy, sz, 0.35)
    const glow = glare(spotTex, 700, 700, sx, sy, sz, 0.1)
    return { hole, photon, arcs, diskBack, diskFront, spot, streak, streak2, flare, glow }
  }, [])

  useFrame(({ clock }) => {
    const k = 0.92 + 0.08 * Math.sin(clock.elapsedTime * 1.3) // a slow shimmer on the glare
    ;(m.spot.material as THREE.SpriteMaterial).opacity = k
    ;(m.streak.material as THREE.SpriteMaterial).opacity = 0.9 * k
  })

  return (
    <group rotation={[0, 0, -0.1]}>
      <primitive object={m.hole} />
      <primitive object={m.photon} /><primitive object={m.arcs} />
      <group rotation={[0.17, 0, 0]}><primitive object={m.diskBack} /><primitive object={m.diskFront} /></group>
      <primitive object={m.glow} /><primitive object={m.spot} /><primitive object={m.streak} /><primitive object={m.streak2} /><primitive object={m.flare} />
    </group>
  )
}

/** The opening-scene sky: the black hole looming close on the horizon, left of centre, with two planets. */
export function SkyBricks() {
  const aspect = useThree((s) => s.size.width / s.size.height)
  const narrow = THREE.MathUtils.clamp((0.7 - aspect) / 0.22, 0, 1)
  const p = useMemo(() => ({
    teal: bricks(ball(5, (x, y) => pick(['#29c7b7', '#2aa8ee', '#8a5cff', '#d65ad1'], Math.floor((y + x * 0.3 + 9) / 2))), 'z', true, PB),
    rust: bricks(ball(3, (x, y, z) => pick(['#e0683c', '#c4492f', '#f09a52'], x * 2 + y + z)), 'z', true, PB),
  }), [])
  useFrame(({ clock }) => { const t = clock.elapsedTime; p.teal.rotation.y = t * 0.012; p.rust.rotation.y = -t * 0.016 })
  return (
    <group position={[-60, THREE.MathUtils.lerp(10, 150, narrow), -340]} scale={THREE.MathUtils.lerp(1.8, 1.1, narrow)}>
      <BlackHole />
      <primitive object={p.teal} position={[-520, 330, -40]} />
      <primitive object={p.rust} position={[560, 330, -140]} />
    </group>
  )
}
