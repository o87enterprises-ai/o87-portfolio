import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { blobFrag, floorFrag, hallFrag, reactorFrag, skyFrag, skyVert, worldVert } from '../../shaders/entry'
import type { Mosaic } from './mosaic'
import { BASE, FLOOR_Y, PAL, RAMP, SAUCER, boulders, buildTerrain } from './world'

type U = { uTime: { value: number } }
/** A colour that the shaders read as it is written (display colours). */
const raw = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const UP = new THREE.Vector3(0, 1, 0)
const { cz, R, G } = SAUCER

/* ───────────────────────── sky and ground ───────────────────────── */

export function Sky({ u }: { u: U }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uTime: u.uTime, cHor: { value: raw(PAL.horizon) }, cLow: { value: raw(PAL.low) }, cMid: { value: raw(PAL.mid) }, cHigh: { value: raw(PAL.high) }, cZen: { value: raw(PAL.zenith) },
      uSun: { value: V(-0.5, 0.16, 0.8) }, uPlanet: { value: V(0.46, 0.22, -0.86).normalize() }, uMoon: { value: V(-0.6, 0.4, -0.69).normalize() },
    },
  }), [u])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ camera }) => { ref.current?.position.copy(camera.position) })
  return <mesh ref={ref} renderOrder={-10} frustumCulled={false} material={mat}><sphereGeometry args={[2500, 32, 20]} /></mesh>
}

export function Ground({ low }: { low: boolean }) {
  const geo = useMemo(() => (low ? buildTerrain(100, 150) : buildTerrain(120, 176)), [low])
  const rocks = useMemo(() => {
    const list = boulders(low ? 170 : 380)
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), list.length)
    const d = new THREE.Object3D(), c = new THREE.Color()
    list.forEach((b, i) => {
      d.position.set(b.x, b.y + b.s * 0.25, b.z); d.rotation.set(b.rot * 0.3, b.rot, 0); d.scale.set(b.s, b.s * 0.62, b.s * 0.9); d.updateMatrix()
      m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(b.c))
    })
    return m
  }, [low])
  return (
    <>
      <mesh geometry={geo} frustumCulled={false}><meshStandardMaterial vertexColors roughness={1} metalness={0} side={THREE.DoubleSide} /></mesh>
      <primitive object={rocks} />
    </>
  )
}

/** Soft dark ellipse on the ground. */
export function Blob({ x, z, w, d, amt }: { x: number; z: number; w: number; d: number; amt: number }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: blobFrag, uniforms: { uAmt: { value: amt } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), [amt])
  return <mesh position={[x, 0.15, z]} rotation={[-Math.PI / 2, 0, 0]} material={mat} renderOrder={1}><planeGeometry args={[w, d]} /></mesh>
}

/* ───────────────────────── the logo, in bricks ───────────────────────── */

const LAYERS = 3

export function Logo({ m }: { m: Mosaic }) {
  const obj = useMemo(() => {
    const g = new THREE.Group(), n = m.cells.length
    const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.96, 0.96, 0.98), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.05 }), n * LAYERS)
    const studGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.3, 14); studGeo.rotateX(Math.PI / 2)
    const studs = new THREE.InstancedMesh(studGeo, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.05 }), n)
    const d = new THREE.Object3D(), c = new THREE.Color()
    let k = 0
    m.cells.forEach((cell, i) => {
      for (let l = 0; l < LAYERS; l++) {
        d.position.set(cell.x, cell.y, -0.5 - l); d.updateMatrix(); bricks.setMatrixAt(k, d.matrix)
        bricks.setColorAt(k++, c.copy(cell.c).multiplyScalar(l === 0 ? 1 : 0.78))
      }
      d.position.set(cell.x, cell.y, 0.15); d.updateMatrix(); studs.setMatrixAt(i, d.matrix); studs.setColorAt(i, cell.c)
    })
    g.add(bricks, studs)
    // the baseplate it stands on
    const w = Math.ceil(m.maxX - m.minX) + 10, x0 = Math.round((m.minX + m.maxX) / 2 - w / 2)
    const plate = new THREE.Mesh(new THREE.BoxGeometry(w, BASE, 10), new THREE.MeshStandardMaterial({ color: '#17a89c', roughness: 0.4 }))
    plate.position.set(x0 + w / 2, BASE / 2, 0)
    const ps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 10), new THREE.MeshStandardMaterial({ color: '#2fd0c0', roughness: 0.35 }), w * 10)
    let j = 0
    for (let ix = 0; ix < w; ix++) for (let iz = 0; iz < 10; iz++) { d.position.set(x0 + ix + 0.5, BASE + 0.1, -4.5 + iz); d.updateMatrix(); ps.setMatrixAt(j++, d.matrix) }
    g.add(plate, ps)
    return g
  }, [m])
  return <primitive object={obj} />
}

/* ───────────────────────── the saucer ───────────────────────── */

/** Surface of revolution with a doorway cut into the rim. Φ runs from +z (the door) round towards +x. */
function buildHull(segs: number) {
  const ctl: [number, number][] = [[0, 0], [14, 0.3], [34, 1.2], [62, 3.0], [92, 5.6], [116, 8.4], [130, 9.8], [134.6, 11.6], [135.2, 17.4], [134.6, 23.2], [130, 26.0], [112, 28.4], [88, 30.2], [58, 31.8], [40, 32.8], [35, 36.2], [28, 40.2], [18, 43.6], [8, 45.8], [0, 46.6]]
  const prof = new THREE.SplineCurve(ctl.map(([r, y]) => new THREE.Vector2(r, G + y))).getPoints(110).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y))
  prof[0].x = 0; prof[prof.length - 1].x = 0
  const J = prof.length
  let rim = 0; prof.forEach((p, j) => { if (p.x > prof[rim].x) rim = j })
  const len: number[] = [0]; for (let j = 1; j < J; j++) len.push(len[j - 1] + prof[j].distanceTo(prof[j - 1]))
  const pos = new Float32Array((segs + 1) * J * 3), uv = new Float32Array((segs + 1) * J * 2), col = new Float32Array((segs + 1) * J * 3)
  const c = new THREE.Color(), t = new THREE.Color()
  const shade = (r: number, y: number, j: number) => {
    const top = j > rim, dome = y > G + 33.6
    if (dome) return c.set('#5fe9d8').lerp(t.set('#d6fff6'), Math.min(1, (y - G - 33.6) / 13))
    if (r > 133 && y > G + 14 && y < G + 21) return c.set('#ff5fd2')                   // glowing rim band
    if (!top) return c.set('#6f64a0').lerp(t.set('#c9bde8'), Math.min(1, r / 130))
    c.set('#b9aee0')
    if (r > 64 && r < 76) c.set('#46dccb')                                                               // teal ring on the top skin
    if (r > 98 && r < 104) c.set('#8f7fc9')
    return c
  }
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2, s = Math.sin(a), co = Math.cos(a)
    for (let j = 0; j < J; j++) {
      const k = i * J + j, r = prof[j].x
      pos.set([r * s, prof[j].y, r * co], k * 3); uv.set([i / segs, len[j] / len[J - 1]], k * 2)
      shade(r, prof[j].y - G, j); col.set([c.r, c.g, c.b], k * 3)
    }
  }
  const idx: number[] = []
  const half = 4                                          // door: 4 steps either side of +z
  for (let i = 0; i < segs; i++) for (let j = 0; j < J - 1; j++) {
    const door = (i < half || i >= segs - half) && (prof[j].x + prof[j + 1].x) / 2 > 131.5
    if (door) continue
    const a = i * J + j, b = a + 1, d = a + J, e = d + 1
    idx.push(a, d, b, b, d, e)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setIndex(idx); g.computeVertexNormals()
  let nb = g.getAttribute('normal'), probe = 20 * J + 3          // a belly vertex should face down
  if (nb.getY(probe) > 0) { for (let q = 0; q < idx.length; q += 3) { const tmp = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = tmp } g.setIndex(idx); g.computeVertexNormals(); nb = g.getAttribute('normal') }
  for (let j = 0; j < J; j++) {                                  // no seam in the shading where the sweep closes
    const a = j, b = segs * J + j, x = nb.getX(a) + nb.getX(b), y = nb.getY(a) + nb.getY(b), z = nb.getZ(a) + nb.getZ(b), l = Math.hypot(x, y, z) || 1
    nb.setXYZ(a, x / l, y / l, z / l); nb.setXYZ(b, x / l, y / l, z / l)
  }
  return g
}

function Strut({ a, b, r, color }: { a: THREE.Vector3; b: THREE.Vector3; r: number; color: string }) {
  const { pos, quat, len } = useMemo(() => {
    const d = b.clone().sub(a), len = d.length()
    return { pos: a.clone().add(b).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), len }
  }, [a, b])
  return <mesh position={pos} quaternion={quat}><cylinderGeometry args={[r, r, len, 14]} /><meshStandardMaterial color={color} roughness={0.45} metalness={0.25} /></mesh>
}

const polar = (r: number, deg: number, y: number) => V(r * Math.sin((deg * Math.PI) / 180), y, cz + r * Math.cos((deg * Math.PI) / 180))

function Gear({ deg }: { deg: number }) {
  const [top, foot, mid, brA, brB] = useMemo(() => {
    const top = polar(88, deg, G + 6.5), foot = polar(113, deg, 2.2)
    return [top, foot, top.clone().lerp(foot, 0.5), polar(64, deg, G + 3.2), top.clone().lerp(foot, 0.62)]
  }, [deg])
  return (
    <group>
      <Strut a={top} b={foot} r={3.4} color="#5a4d8a" />
      <Strut a={mid} b={foot} r={2.2} color="#cfc6f0" />
      <Strut a={brA} b={brB} r={1.3} color="#4a3d78" />
      <mesh position={[foot.x, 1.2, foot.z]}><cylinderGeometry args={[9, 10.5, 2.4, 24]} /><meshStandardMaterial color="#6a5aa0" roughness={0.6} /></mesh>
      <mesh position={[top.x, top.y, top.z]}><sphereGeometry args={[4.6, 16, 12]} /><meshStandardMaterial color="#8f84c0" roughness={0.4} /></mesh>
    </group>
  )
}

const hex = (h: string, s = 1) => new THREE.Color(h).multiplyScalar(s)
const TEAL = new THREE.Color('#4df0ff')

export function Saucer({ u, low }: { u: U; low: boolean }) {
  const hull = useMemo(() => buildHull(240), [])
  const hall = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: hallFrag, side: THREE.BackSide, uniforms: { uTime: u.uTime } }), [u])
  const floorM = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: floorFrag, uniforms: { uTime: u.uTime, uCore: { value: V(0, FLOOR_Y, cz) } } }), [u])
  const reactorM = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: reactorFrag, uniforms: { uTime: u.uTime } }), [u])

  const ramp = useMemo(() => {
    const sill = V(0, FLOOR_Y, RAMP.sillZ), foot = V(0, 0.4, RAMP.footZ), d = foot.clone().sub(sill)
    const len = d.length(), dir = d.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir)
    return { pos: sill.clone().add(foot).multiplyScalar(0.5).add(V(0, -0.6, 0)), q, len, dir, sill }
  }, [])

  // rim lights, ring of running colour round the edge (not across the doorway)
  const rim = useMemo(() => {
    const n = 84, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1.5, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), n), d = new THREE.Object3D()
    const keep: number[] = []
    for (let i = 0; i < n; i++) {
      const deg = (i / n) * 360; if (deg < 11 || deg > 349) continue
      d.position.copy(polar(136, deg, G + 17.4)); d.updateMatrix(); m.setMatrixAt(keep.length, d.matrix); keep.push(deg)
    }
    m.count = keep.length
    return { m, keep }
  }, [])
  // pillars round the hall, light strips on the deck leading to the reactor
  const hallBits = useMemo(() => {
    const d = new THREE.Object3D(), pil: THREE.Matrix4[] = [], strips: THREE.Matrix4[] = []
    for (let i = 0; i < 28; i++) {
      const deg = (i / 28) * 360 + 4; if (deg < 22 || deg > 338) continue
      d.position.copy(polar(104, deg, FLOOR_Y + 9.7)); d.rotation.set(0, (deg * Math.PI) / 180, 0); d.updateMatrix(); pil.push(d.matrix.clone())
    }
    for (let k = 0; k < 18; k++) for (const sx of [-6, 6]) { d.position.set(sx, FLOOR_Y + 0.12, -52 - k * 6); d.rotation.set(0, 0, 0); d.updateMatrix(); strips.push(d.matrix.clone()) }
    return { pil, strips }
  }, [])
  const pillars = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 19.4, 3.2), new THREE.MeshBasicMaterial({ color: '#261a58' }), hallBits.pil.length)
    const g = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 17, 0.7), new THREE.MeshBasicMaterial({ color: hex('#46f0ff', 2.2), toneMapped: false }), hallBits.pil.length)
    const off = new THREE.Matrix4().makeTranslation(0, 0, -1.9)
    hallBits.pil.forEach((mx, i) => { m.setMatrixAt(i, mx); g.setMatrixAt(i, mx.clone().multiply(off)) })
    return { m, g }
  }, [hallBits])
  const strips = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.18, 3.4), new THREE.MeshBasicMaterial({ toneMapped: false }), hallBits.strips.length)
    hallBits.strips.forEach((mx, i) => m.setMatrixAt(i, mx))
    return m
  }, [hallBits])

  const rings = useRef<THREE.Group>(null)
  const col = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const rm = rim.m
    rim.keep.forEach((deg, i) => {
      const w = 0.5 + 0.5 * Math.sin(deg * 0.12 - t * 3.2)
      col.set(w > 0.7 ? '#ffffff' : i % 2 ? '#ff5fd2' : '#46f0ff').multiplyScalar(0.35 + w * 2.0)
      rm.setColorAt(i, col)
    })
    if (rm.instanceColor) rm.instanceColor.needsUpdate = true
    for (let i = 0; i < strips.count; i++) {                      // a chase of light down the deck towards the reactor
      const w = Math.max(0, Math.sin(Math.floor(i / 2) * 0.7 - t * 5.0))
      strips.setColorAt(i, col.set('#ff9a3c').lerp(TEAL, w).multiplyScalar(0.4 + w * 2.2))
    }
    if (strips.instanceColor) strips.instanceColor.needsUpdate = true
    if (rings.current) { rings.current.children.forEach((r, i) => { r.rotation.y = t * (0.5 + i * 0.3) * (i % 2 ? -1 : 1); r.position.y = Math.sin(t * 0.8 + i * 2) * 2.2 }) }
  })

  const post = (x: number, hgt: number) => <mesh position={[x, FLOOR_Y + hgt / 2, cz + R + 0.7]}><boxGeometry args={[1.4, hgt, 1.4]} /><meshBasicMaterial color={hex('#ff5fd2', 2)} toneMapped={false} /></mesh>
  const railM = <meshBasicMaterial color={hex('#46f0ff', 2)} toneMapped={false} />
  return (
    <group>
      <mesh geometry={hull} position={[0, 0, cz]}><meshStandardMaterial vertexColors roughness={0.42} metalness={0.15} emissive="#1d1440" emissiveIntensity={0.6} /></mesh>
      <mesh geometry={hull} material={hall} position={[0, 0, cz]} />
      {/* deck, and the doorway threshold */}
      <mesh position={[0, FLOOR_Y, cz]} rotation={[-Math.PI / 2, 0, 0]} material={floorM}><circleGeometry args={[127, 72]} /></mesh>
      <mesh position={[0, FLOOR_Y - 0.47, cz + 132.3]}><boxGeometry args={[26, 1, 10.6]} /><meshStandardMaterial color="#4a4084" roughness={0.5} metalness={0.2} /></mesh>
      {/* ramp */}
      <group position={ramp.pos} quaternion={ramp.q}>
        <mesh><boxGeometry args={[24, 1.2, ramp.len]} /><meshStandardMaterial color="#3a3068" roughness={0.55} metalness={0.2} /></mesh>
        {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[0, 0.65, -ramp.len / 2 + (i + 0.5) * (ramp.len / 14)]}><boxGeometry args={[22.6, 0.14, 0.9]} /><meshStandardMaterial color="#201a40" roughness={0.8} /></mesh>)}
        {[-11.8, 11.8].map((x) => <mesh key={x} position={[x, 0.9, 0]}><boxGeometry args={[0.6, 0.6, ramp.len]} />{railM}</mesh>)}
      </group>
      {/* doorway trim */}
      {post(-14.2, 16.5)}{post(14.2, 16.5)}
      <mesh position={[0, G + 26.3, cz + R + 0.7]}><boxGeometry args={[29.5, 1.1, 1.4]} /><meshBasicMaterial color={hex('#ff5fd2', 2)} toneMapped={false} /></mesh>
      {/* landing gear */}
      <Gear deg={52} /><Gear deg={-52} /><Gear deg={180} />
      <primitive object={rim.m} />
      {/* interior */}
      <primitive object={pillars.m} /><primitive object={pillars.g} /><primitive object={strips} />
      <mesh position={[0, FLOOR_Y + 18, cz]} material={reactorM}><cylinderGeometry args={[5.6, 5.6, 36, 28, 1, true]} /></mesh>
      <mesh position={[0, FLOOR_Y + 1.5, cz]}><cylinderGeometry args={[12, 14, 3, 32]} /><meshBasicMaterial color="#2a1a66" /></mesh>
      <group ref={rings} position={[0, FLOOR_Y + 17, cz]}>
        {[10, 13, 16].map((r, i) => <mesh key={r} rotation={[Math.PI / 2 + i * 0.12, 0, 0]}><torusGeometry args={[r, 0.55, 8, low ? 40 : 72]} /><meshBasicMaterial color={hex(i === 1 ? '#46f0ff' : '#ff5fd2', 2)} toneMapped={false} /></mesh>)}
      </group>
      <pointLight position={[0, FLOOR_Y + 12, cz + 40]} color="#8fe8ff" intensity={low ? 900 : 1400} distance={150} decay={1.6} />
      <pointLight position={[0, FLOOR_Y + 8, RAMP.sillZ + 6]} color="#b8f4ff" intensity={600} distance={70} decay={1.4} />
    </group>
  )
}
