import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

/* Real brick models hanging in the sky: a black hole with its disk, the dwarf star it is feeding on, and two planets. */

const B = 8                                             // one sky brick, in world studs
type Cell = { x: number; y: number; z: number; c: string }

/** Bricks with a stud each, facing `face`. Unlit ones keep their own colour, for things that glow or swallow light. */
function bricks(cells: Cell[], face: 'y' | 'z', lit: boolean, size = B) {
  const mat = lit ? new THREE.MeshStandardMaterial({ roughness: 0.35, fog: false }) : new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })
  const stud = new THREE.CylinderGeometry(size * 0.3, size * 0.3, size * 0.24, 10)
  if (face === 'z') stud.rotateX(Math.PI / 2)
  const box = new THREE.InstancedMesh(new THREE.BoxGeometry(size * 0.92, size * 0.92, size * 0.92), mat, cells.length)
  const studs = new THREE.InstancedMesh(stud, mat, cells.length)
  const d = new THREE.Object3D(), c = new THREE.Color()
  cells.forEach((p, i) => {
    d.position.set(p.x * size, p.y * size, p.z * size); d.updateMatrix(); box.setMatrixAt(i, d.matrix); box.setColorAt(i, c.set(p.c))
    d.position[face] += size * 0.56; d.updateMatrix(); studs.setMatrixAt(i, d.matrix); studs.setColorAt(i, c.multiplyScalar(1.25))
  })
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

/** A flat ring in the x/z plane (or facing the camera when `upright`). */
function ring(r0: number, r1: number, colour: (r: number, a: number) => string, upright = false) {
  const out: Cell[] = []
  for (let i = -Math.ceil(r1); i <= r1; i++) for (let j = -Math.ceil(r1); j <= r1; j++) {
    const r = Math.hypot(i, j)
    if (r >= r0 && r <= r1) out.push({ x: i, y: upright ? j : 0, z: upright ? 0 : j, c: colour(r, Math.atan2(j, i)) })
  }
  return out
}

const pick = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length]
const STREAM = 36

export function SkyBricks() {
  const aspect = useThree((s) => s.size.width / s.size.height)
  // high and centred over the saucer on every screen, as on phones; squarer screens stand the camera closer, so it sits a little lower.
  const narrow = THREE.MathUtils.clamp((0.7 - aspect) / 0.22, 0, 1), wide = THREE.MathUtils.clamp((aspect - 0.8) / 0.5, 0, 1)
  const m = useMemo(() => {
    const hole = bricks(ball(10, (x, y, z) => pick(['#07040c', '#0d0716', '#040208'], x + y * 2 + z * 3)), 'z', false)
    const halo = bricks(ring(11.2, 12.3, (_, a) => (a > 0 ? '#ffd34d' : '#ff8a1f'), true), 'z', false)
    const disk = bricks(ring(14, 23, (r, a) => pick(['#fff1a8', '#ffd34d', '#ffab2e', '#ff7a1a', '#e8481f'], Math.floor((r - 14) / 2 + Math.sin(a * 5 + r) * 0.8))), 'y', false)
    const star = bricks(ball(4, (x, y, z) => pick(['#ffffff', '#d8f4ff', '#a6e4ff'], x + y + z)), 'z', false)
    const teal = bricks(ball(5, (x, y) => pick(['#29c7b7', '#2aa8ee', '#8a5cff', '#d65ad1'], Math.floor((y + x * 0.3 + 9) / 2))), 'z', true)
    const rust = bricks(ball(3, (x, y, z) => pick(['#e0683c', '#c4492f', '#f09a52'], x * 2 + y + z)), 'z', true)
    const stream = bricks(Array.from({ length: STREAM }, () => ({ x: 0, y: 0, z: 0, c: '#bfe9ff' })), 'z', false)
    return { hole, halo, disk, star, teal, rust, stream }
  }, [])

  const spin = useRef<THREE.Group>(null)
  const d = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, a = t * 0.006 + 0.5
    // the two swing round their common centre, the heavy hole far less than the star
    m.hole.position.set(-Math.cos(a) * 18, -Math.sin(a) * 7, 0)
    m.halo.position.copy(m.hole.position); spin.current?.position.copy(m.hole.position)
    m.star.position.set(Math.cos(a) * 215, Math.sin(a) * 75 + 45, 60 + Math.sin(a) * 90)
    m.star.rotation.y = t * 0.02; m.teal.rotation.y = t * 0.012; m.rust.rotation.y = -t * 0.016
    m.disk.rotation.y = t * 0.015
    // loose bricks drawn off the star into the disk
    m.stream.children.forEach((mesh) => {
      const inst = mesh as THREE.InstancedMesh
      for (let i = 0; i < STREAM; i++) {
        const k = (i / STREAM + t * 0.004) % 1
        d.position.lerpVectors(m.star.position, m.hole.position, k * 0.62)
        d.position.y += Math.sin(k * Math.PI) * 38
        d.position.x += Math.sin(i * 12.9) * 7; d.position.z += Math.cos(i * 7.7) * 7
        d.scale.setScalar(1 - k * 0.55); d.rotation.set(t * 0.03 + i, t * 0.02 + i, 0); d.updateMatrix()
        inst.setMatrixAt(i, d.matrix)
      }
      inst.instanceMatrix.needsUpdate = true
      inst.frustumCulled = false
    })
  })

  return (
    <group position={[0, THREE.MathUtils.lerp(165, 250, narrow) - 30 * wide, -600]} scale={THREE.MathUtils.lerp(0.7, 1, narrow)}>
      <primitive object={m.hole} /><primitive object={m.halo} />
      <group ref={spin}><group rotation={[0.42, 0, 0.14]}><primitive object={m.disk} /></group></group>
      <primitive object={m.star} /><primitive object={m.stream} />
      <primitive object={m.teal} position={[-215, 105, -60]} />
      <primitive object={m.rust} position={[190, 125, -180]} />
    </group>
  )
}
