import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { N, STEP, WORKS } from '../../data/works'
import { getState } from '../../lib/store'
import { floorFrag, reactorFrag, worldVert } from '../../shaders/entry'
import { FLOOR_Y, SAUCER, smoothstep } from '../Entry/world'

/* The hall inside the ship. It is drawn by both the opening scene and the cockpit, so the two match exactly. */

const cz = SAUCER.cz
const TEAL = new THREE.Color('#4df0ff')
const hex = (h: string, s = 1) => new THREE.Color(h).multiplyScalar(s)

/** Where the fly-in ends and the cockpit sits. Tall screens stand further back with a wider lens. */
export function hallPose(aspect: number) {
  const tall = 1 - smoothstep(0.75, 1.25, aspect)
  return { pos: new THREE.Vector3(0, FLOOR_Y + 5.5, cz + 34 + 50 * tall), look: new THREE.Vector3(0, FLOOR_Y + 5.9, cz), fov: 60 + 14 * tall }
}

/** `open` (0..1) draws the bays down into the deck while the walls open to space. */
export function Hall({ u, low, open }: { u: { uTime: { value: number } }; low: boolean; open?: { value: number } }) {
  const floorM = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: floorFrag, uniforms: { uTime: u.uTime, uCore: { value: new THREE.Vector3(0, FLOOR_Y, cz) } } }), [u])
  const reactorM = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: reactorFrag, uniforms: { uTime: u.uTime } }), [u])
  const strips = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.18, 3.4), new THREE.MeshBasicMaterial({ toneMapped: false }), 36), d = new THREE.Object3D()
    for (let k = 0; k < 18; k++) [-6, 6].forEach((x, j) => { d.position.set(x, FLOOR_Y + 0.12, -52 - k * 6); d.updateMatrix(); m.setMatrixAt(k * 2 + j, d.matrix) })
    return m
  }, [])
  const pics = useMemo(() => WORKS.map((w) => { const t = new THREE.TextureLoader().load(w.img); t.colorSpace = THREE.SRGBColorSpace; return t }), [])
  useEffect(() => () => pics.forEach((t) => t.dispose()), [pics])

  const ring = useRef<THREE.Group>(null), bays = useRef<THREE.Group>(null), rings = useRef<THREE.Group>(null)
  const col = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    for (let i = 0; i < strips.count; i++) {                      // a chase of light down the deck towards the reactor
      const w = Math.max(0, Math.sin(Math.floor(i / 2) * 0.7 - t * 5.0))
      strips.setColorAt(i, col.set('#ff9a3c').lerp(TEAL, w).multiplyScalar(0.4 + w * 2.2))
    }
    if (strips.instanceColor) strips.instanceColor.needsUpdate = true
    rings.current?.children.forEach((r, i) => { r.rotation.y = t * (0.5 + i * 0.3) * (i % 2 ? -1 : 1); r.position.y = Math.sin(t * 0.8 + i * 2) * 2.2 })
    const g = ring.current
    if (g) {                                                      // turn the chosen bay to the far wall, the short way round
      const d = Math.atan2(Math.sin(-getState().idx * STEP - g.rotation.y), Math.cos(-getState().idx * STEP - g.rotation.y))
      g.rotation.y += Math.abs(d) < 0.001 ? d : d * (1 - Math.exp(-Math.min(dt, 0.1) * 5))
    }
    if (bays.current) bays.current.position.y = -(open?.value ?? 0) * 26
  })

  return (
    <group>
      <mesh position={[0, FLOOR_Y, cz]} rotation={[-Math.PI / 2, 0, 0]} material={floorM}><circleGeometry args={[127, 72]} /></mesh>
      <primitive object={strips} />
      <group ref={ring} position={[0, 0, cz]}>
        {WORKS.map((w, i) => {                                     // pillars between the bays
          const a = Math.PI + (i + 0.5) * STEP
          return (
            <group key={w.n} position={[104 * Math.sin(a), FLOOR_Y + 9.7, 104 * Math.cos(a)]} rotation={[0, a, 0]}>
              <mesh><boxGeometry args={[3.2, 19.4, 3.2]} /><meshBasicMaterial color="#261a58" /></mesh>
              <mesh position={[0, 0, -1.9]}><boxGeometry args={[0.7, 17, 0.7]} /><meshBasicMaterial color={hex('#46f0ff', 2.2)} toneMapped={false} /></mesh>
            </group>
          )
        })}
        <group ref={bays}>
          {Array.from({ length: N }, (_, i) => {
            const a = Math.PI + i * STEP
            return (
              <group key={i} position={[101 * Math.sin(a), FLOOR_Y + 11, 101 * Math.cos(a)]} rotation={[0, a + Math.PI, 0]}>
                <mesh><planeGeometry args={[31, 20.5]} /><meshBasicMaterial color={hex('#46f0ff', 1.4)} toneMapped={false} /></mesh>
                <mesh position={[0, 0, 0.3]}><planeGeometry args={[29.6, 19.1]} /><meshBasicMaterial map={pics[i]} color="#d8d8e8" /></mesh>
              </group>
            )
          })}
        </group>
      </group>
      <mesh position={[0, FLOOR_Y + 18, cz]} material={reactorM}><cylinderGeometry args={[5.6, 5.6, 36, 28, 1, true]} /></mesh>
      <mesh position={[0, FLOOR_Y + 1.5, cz]}><cylinderGeometry args={[12, 14, 3, 32]} /><meshBasicMaterial color="#2a1a66" /></mesh>
      <pointLight position={[0, FLOOR_Y + 12, cz + 40]} color="#8fe8ff" intensity={low ? 900 : 1400} distance={150} decay={1.6} />
      <group ref={rings} position={[0, FLOOR_Y + 17, cz]}>
        {[10, 13, 16].map((r, i) => <mesh key={r} rotation={[Math.PI / 2 + i * 0.12, 0, 0]}><torusGeometry args={[r, 0.55, 8, low ? 40 : 72]} /><meshBasicMaterial color={hex(i === 1 ? '#46f0ff' : '#ff5fd2', 2)} toneMapped={false} /></mesh>)}
      </group>
    </group>
  )
}
