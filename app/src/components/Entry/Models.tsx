import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { blobFrag, hallFrag, skyBakeFrag, skyBakeVert, skyFrag, skyVert, worldVert } from '../../shaders/entry'
import type { Mosaic } from './mosaic'
import { BrickGround, BrickHull, BrickLeg, BrickRamp, Pilot } from './Bricks'
import { Hall } from '../Hall/Hall'
import { pressBay } from './HallTouch'
import { entry } from '../../lib/entry'
import { BASE, FLOOR_Y, LOGO_Z, PAL, RAMP, SAUCER, buildTerrain, smoothstep } from './world'

type U = { uTime: { value: number } }
/** A colour that the shaders read as it is written (display colours). */
const raw = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const UP = new THREE.Vector3(0, 1, 0)
const { cz, R, G } = SAUCER

/* ───────────────────────── sky and ground ───────────────────────── */

export function Sky() {
  const gl = useThree((s) => s.gl), invalidate = useThree((s) => s.invalidate)
  const target = useMemo(() => new THREE.WebGLRenderTarget(720, 360, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, depthBuffer: false }), [])
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uSky: { value: target.texture } } }), [target])
  // paint the sky once; again only if the phone throws the graphics context away
  useEffect(() => {
    const paint = () => {
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        vertexShader: skyBakeVert, fragmentShader: skyBakeFrag, depthTest: false,
        uniforms: { cHor: { value: raw(PAL.horizon) }, cLow: { value: raw(PAL.low) }, cMid: { value: raw(PAL.mid) }, cHigh: { value: raw(PAL.high) }, cZen: { value: raw(PAL.zenith) } },
      }))
      gl.setRenderTarget(target); gl.render(quad, new THREE.Camera()); gl.setRenderTarget(null)
      quad.geometry.dispose(); quad.material.dispose(); invalidate()
    }
    paint()
    gl.domElement.addEventListener('webglcontextrestored', paint)
    return () => { gl.domElement.removeEventListener('webglcontextrestored', paint); target.dispose() }
  }, [gl, target, invalidate])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ camera }) => { ref.current?.position.copy(camera.position) })
  return <mesh ref={ref} renderOrder={-10} frustumCulled={false} material={mat}><sphereGeometry args={[2500, 32, 20]} /></mesh>
}

export function Ground({ low }: { low: boolean }) {
  const geo = useMemo(() => (low ? buildTerrain(100, 150) : buildTerrain(120, 176)), [low])
  return (
    <>
      {/* the smooth land only shows beyond the brick-built ground, so it sits just under it */}
      <mesh geometry={geo} position={[0, -3.4, 0]} frustumCulled={false}><meshStandardMaterial vertexColors roughness={1} metalness={0} side={THREE.DoubleSide} flatShading /></mesh>
      <BrickGround low={low} />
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
  return <primitive object={obj} position={[0, 0, LOGO_Z]} />
}

/* ───────────────────────── the saucer ───────────────────────── */

/** Surface of revolution with a doorway cut into the rim. Φ runs from +z (the door) round towards +x. */
export function buildHull(segs: number) {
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

const polar = (r: number, deg: number, y: number) => V(r * Math.sin((deg * Math.PI) / 180), y, cz + r * Math.cos((deg * Math.PI) / 180))

function Gear({ deg }: { deg: number }) {
  const [top, foot] = useMemo(() => [polar(88, deg, G + 6.5), polar(113, deg, 2.2)], [deg])
  return <BrickLeg a={top} b={foot} />
}

const hex = (h: string, s = 1) => new THREE.Color(h).multiplyScalar(s)

export function Saucer({ u, low }: { u: U; low: boolean }) {
  const hull = useMemo(() => buildHull(240), [])
  const hall = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: hallFrag, side: THREE.BackSide, uniforms: { uTime: u.uTime } }), [u])

  // rim lights, ring of running colour round the edge (not across the doorway)
  const rim = useMemo(() => {
    const n = 84, m = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), new THREE.MeshBasicMaterial({ toneMapped: false }), n), d = new THREE.Object3D()
    const keep: number[] = []
    for (let i = 0; i < n; i++) {
      const deg = (i / n) * 360; if (deg < 11 || deg > 349) continue
      d.position.copy(polar(139, deg, G + 17.4)); d.updateMatrix(); m.setMatrixAt(keep.length, d.matrix); keep.push(deg)
    }
    m.count = keep.length
    return { m, keep }
  }, [])
  const col = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const rm = rim.m
    rim.keep.forEach((deg, i) => {
      const w = 0.5 + 0.5 * Math.sin(deg * 0.12 - t * 3.2)
      col.set(w > 0.7 ? '#ffffff' : i % 2 ? '#ff5fd2' : '#46f0ff').multiplyScalar(0.35 + w * 2.0)
      rm.setColorAt(i, col)
    })
    if (rm.instanceColor) rm.instanceColor.needsUpdate = true
  })

  const post = (x: number, hgt: number) => <mesh position={[x, FLOOR_Y + hgt / 2, cz + R + 0.7]}><boxGeometry args={[1.4, hgt, 1.4]} /><meshBasicMaterial color={hex('#ff5fd2', 2)} toneMapped={false} /></mesh>
  return (
    <group>
      <BrickHull low={low} />
      <mesh geometry={hull} material={hall} position={[0, 0, cz]} />
      {/* deck, and the doorway threshold */}
      <mesh position={[0, FLOOR_Y - 0.47, cz + 132.3]}><boxGeometry args={[26, 1, 10.6]} /><meshStandardMaterial color="#4a4084" roughness={0.5} metalness={0.2} /></mesh>
      <BrickRamp />
      <Pilot />
      {/* doorway trim */}
      {post(-14.2, 16.5)}{post(14.2, 16.5)}
      <mesh position={[0, G + 26.3, cz + R + 0.7]}><boxGeometry args={[29.5, 1.1, 1.4]} /><meshBasicMaterial color={hex('#ff5fd2', 2)} toneMapped={false} /></mesh>
      {/* landing gear */}
      <Gear deg={52} /><Gear deg={-52} /><Gear deg={180} />
      <primitive object={rim.m} />
      {/* interior */}
      <Hall u={u} low={low} dissolve={() => smoothstep(0.8, 0.92, entry.p)} onPick={pressBay} />
      <pointLight position={[0, FLOOR_Y + 8, RAMP.sillZ + 6]} color="#b8f4ff" intensity={600} distance={70} decay={1.4} />
    </group>
  )
}
