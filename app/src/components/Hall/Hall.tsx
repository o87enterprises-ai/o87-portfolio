import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { N, STEP, WORKS } from '../../data/works'
import { getState, setState, useStore } from '../../lib/store'
import { entry } from '../../lib/entry'
import { floorFrag, reactorFrag, worldVert } from '../../shaders/entry'
import { FLOOR_Y, SAUCER, smoothstep } from '../Entry/world'
import { Lever } from './Lever'
import { Invasion } from './Invasion'

/* The hall inside the ship. It is drawn by both the opening scene and the cockpit, so the two match exactly. */

const cz = SAUCER.cz
/** The invasion lever: inside the ship, right of the way in. */
export const LEVER = { x: 16, z: cz + 34 }
const TEAL = new THREE.Color('#4df0ff')
const hex = (h: string, s = 1) => new THREE.Color(h).multiplyScalar(s)

/** The bays: the viewports in the ring wall. The one the ring has turned to the far end is "front". */
export const BAY = { w: 31, h: 20.5, y: 11, r: 101, rim: 0.7 }
const sstep = (a: number, b: number, x: number) => smoothstep(a, b, x)
/** How far (radians) the ring still has to turn to bring the chosen viewport to the front. */
export const hallTurn = { d: 0 }
/** Where the ring of bays has turned to (radians), so anything that points at a bay can find it. */
export const hallRing = { rot: 0 }

/** Where the fly-in ends and the cockpit sits: just past the power rod, facing the front viewport. Tall screens get a wider lens. */
export function hallPose(aspect: number) {
  const tall = 1 - smoothstep(0.75, 1.25, aspect)
  return { pos: new THREE.Vector3(0, FLOOR_Y + 5.5, cz - 24), look: new THREE.Vector3(0, FLOOR_Y + 8.5, cz - BAY.r), fov: 60 + 14 * tall }
}

/**
 * `eng` (0..1) makes every viewport but the front one disappear, farthest first.
 * `win` (0..1) clears the front viewport's picture so it becomes a window. `onPick` is called with the index of a clicked viewport.
 */
export function Hall({ u, low, eng, win, onPick, dissolve, fade }: { u: { uTime: { value: number } }; low: boolean; fade?: { value: number }; dissolve?: () => number; eng?: { value: number }; win?: { value: number }; onPick?: (i: number) => void }) {
  const floorM = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: floorFrag, uniforms: { uTime: u.uTime, uCore: { value: new THREE.Vector3(0, FLOOR_Y, cz) }, uFade: fade ?? { value: 0 } } }), [u, fade])
  const reactorM = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: reactorFrag, uniforms: { uTime: u.uTime, uDissolve: { value: 0 } } }), [u])
  const baseM = useMemo(() => new THREE.MeshBasicMaterial({ color: '#2a1a66', transparent: true }), [])
  const ringMs = useMemo(() => [0, 1, 2].map((i) => new THREE.MeshBasicMaterial({ color: hex(i === 1 ? '#46f0ff' : '#ff5fd2', 2), toneMapped: false, transparent: true })), [])
  const rod = useRef<THREE.Group>(null)
  const strips = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.18, 3.4), new THREE.MeshBasicMaterial({ toneMapped: false }), 36), d = new THREE.Object3D()
    for (let k = 0; k < 18; k++) [-6, 6].forEach((x, j) => { d.position.set(x, FLOOR_Y + 0.12, -52 - k * 6); d.updateMatrix(); m.setMatrixAt(k * 2 + j, d.matrix) })
    return m
  }, [])
  const pics = useMemo(() => WORKS.map((w) => {
    const cw = 1240, ch = 800, cv = document.createElement('canvas'); cv.width = cw; cv.height = ch
    const g = cv.getContext('2d')!; g.fillStyle = '#060818'; g.fillRect(0, 0, cw, ch)
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
    const im = new Image()
    im.onload = () => {
      const k = Math.min(cw / im.width, ch / im.height), dw = im.width * k, dh = im.height * k
      g.drawImage(im, (cw - dw) / 2, (ch - dh) / 2, dw, dh); t.needsUpdate = true
    }
    im.src = w.img
    return new THREE.MeshBasicMaterial({ map: t, color: '#d8d8e8', transparent: true })
  }), [])
  useEffect(() => () => pics.forEach((m) => { m.map?.dispose(); m.dispose() }), [pics])
  const frameGeo = useMemo(() => {
    const hw = BAY.w / 2, hh = BAY.h / 2, s = new THREE.Shape(), h = new THREE.Path()
    s.moveTo(-hw, -hh); s.lineTo(hw, -hh); s.lineTo(hw, hh); s.lineTo(-hw, hh); s.closePath()
    const iw = hw - BAY.rim, ih = hh - BAY.rim
    h.moveTo(-iw, -ih); h.lineTo(-iw, ih); h.lineTo(iw, ih); h.lineTo(iw, -ih); h.closePath()
    s.holes.push(h)
    return new THREE.ShapeGeometry(s)
  }, [])
  const frameM = useMemo(() => new THREE.MeshBasicMaterial({ color: hex('#46f0ff', 1.4), toneMapped: false, transparent: true }), [])

  const ring = useRef<THREE.Group>(null), bays = useRef<THREE.Group>(null), posts = useRef<THREE.Group>(null), rings = useRef<THREE.Group>(null)
  const col = useMemo(() => new THREE.Color(), [])
  const camera = useThree((s) => s.camera)
  const phase = useStore((s) => s.phase)
  const spinRef = useRef<{ start: number; target: number; t: number } | null>(null)

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (dissolve) entry.nearLever = entry.nav && getState().phase === 'idle' && !spinRef.current && Math.hypot(camera.position.x - LEVER.x, camera.position.z - LEVER.z) < 24 && camera.position.y > FLOOR_Y
    for (let i = 0; i < strips.count; i++) {
      const w = Math.max(0, Math.sin(Math.floor(i / 2) * 0.7 - t * 5.0))
      strips.setColorAt(i, col.set('#ff9a3c').lerp(TEAL, w).multiplyScalar(0.4 + w * 2.2))
    }
    if (strips.instanceColor) strips.instanceColor.needsUpdate = true
    strips.visible = (fade?.value ?? 0) < 0.3
    rings.current?.children.forEach((r, i) => { r.rotation.y = t * (0.5 + i * 0.3) * (i % 2 ? -1 : 1); r.position.y = Math.sin(t * 0.8 + i * 2) * 2.2 })
    const g = ring.current
    if (g) {
      g.visible = getState().phase !== 'invasion'     // the fight: every card goes, leaving the hall open
      if (spinRef.current) {
        const sp = spinRef.current
        sp.t = Math.min(1, sp.t + (entry.paused ? 0 : dt) / 3.5)
        const e = 1 - Math.pow(1 - sp.t, 3)
        g.rotation.y = sp.start + (sp.target - sp.start) * e
        hallRing.rot = g.rotation.y
        hallTurn.d = 0
        if (sp.t >= 1) {
          spinRef.current = null
          if (entry.nav) setState({ phase: 'invasion' })     // left walk mode mid-spin: no game
        }
      } else if (getState().phase === 'invasion') {
        hallRing.rot = g.rotation.y
      } else {
        const d = Math.atan2(Math.sin(getState().idx * STEP - g.rotation.y), Math.cos(getState().idx * STEP - g.rotation.y))
        g.rotation.y += Math.abs(d) < 0.001 ? d : d * (1 - Math.exp(-Math.min(dt, 0.1) * 5))
        hallTurn.d = Math.abs(d); hallRing.rot = g.rotation.y
      }
    }
    const dis = dissolve ? dissolve() : 1
    if (rod.current) rod.current.visible = dis < 0.995
    reactorM.uniforms.uDissolve.value = dis; baseM.opacity = 1 - dis; ringMs.forEach((m) => { m.opacity = 1 - dis })
    const idx = getState().idx, e = eng?.value ?? 0, wv = win?.value ?? 0
    const shrink = (from: number) => {
      const d = Math.abs(from - idx) % N, far = Math.min(d, N - d) / (N / 2), lo = 0.5 * (1 - far)
      return 1 - sstep(lo, lo + 0.45, e)
    }
    bays.current?.children.forEach((b, i) => {
      const s = i === idx ? 1 : shrink(i)
      b.visible = s > 0.01; b.scale.setScalar(Math.max(s, 0.001))
    })
    posts.current?.children.forEach((p, i) => { const s = shrink(i + 0.5); p.visible = s > 0.01; p.scale.setScalar(Math.max(s, 0.001)) })
    // Once the front picture starts clearing it must stop writing depth, and once clear it must not draw at all: an invisible plane still hides the sky and warp behind it (the card cutout).
    pics.forEach((m, i) => { const f = i === idx && wv > 0; m.opacity = i === idx ? 1 - wv : 1; m.depthWrite = !f; m.visible = !(f && wv > 0.99) })
    frameM.opacity = 1 - wv; frameM.depthWrite = wv === 0; frameM.visible = wv < 0.99
  })

  const handlePull = () => {
    if (!entry.nav || entry.paused || getState().phase !== 'idle' || spinRef.current) return    // the game only starts from walk mode (Play)
    const g = ring.current
    if (!g) return
    const start = g.rotation.y
    const target = start - Math.PI * 2    // one full turn, then the walls open
    spinRef.current = { start, target, t: 0 }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'l' && e.key !== 'L') return          // not E (turns the walker) or F (touches a project)
      if (getState().phase !== 'idle' || spinRef.current) return
      const p = camera.position
      const dx = p.x - LEVER.x, dz = p.z - LEVER.z
      if (dx * dx + dz * dz < 24 * 24 && p.y > FLOOR_Y) handlePull()
    }
    const onButton = () => { if (dissolve) handlePull() }     // the on-screen Pull lever button
    window.addEventListener('keydown', onKey); window.addEventListener('o87:lever', onButton)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('o87:lever', onButton) }
  }, [camera])

  return (
    <group>
      <mesh position={[0, FLOOR_Y, cz]} rotation={[-Math.PI / 2, 0, 0]} material={floorM}><circleGeometry args={[127, 72]} /></mesh>
      <primitive object={strips} />
      <group ref={ring} position={[0, 0, cz]}>
        <group ref={posts}>
          {WORKS.map((w, i) => {
            const a = Math.PI - (i + 0.5) * STEP
            return (
              <group key={w.n} position={[104 * Math.sin(a), FLOOR_Y + 9.7, 104 * Math.cos(a)]} rotation={[0, a, 0]}>
                <mesh><boxGeometry args={[3.2, 19.4, 3.2]} /><meshBasicMaterial color="#261a58" /></mesh>
                <mesh position={[0, 0, -1.9]}><boxGeometry args={[0.7, 17, 0.7]} /><meshBasicMaterial color={hex('#46f0ff', 2.2)} toneMapped={false} /></mesh>
              </group>
            )
          })}
        </group>
        <group ref={bays}>
          {Array.from({ length: N }, (_, i) => {
            const a = Math.PI - i * STEP
            return (
              <group key={i} position={[BAY.r * Math.sin(a), FLOOR_Y + BAY.y, BAY.r * Math.cos(a)]} rotation={[0, a + Math.PI, 0]}
                onClick={onPick && phase !== 'invasion' ? (ev) => { ev.stopPropagation(); onPick(i) } : undefined}
                onPointerOver={onPick ? () => { document.body.style.cursor = 'pointer' } : undefined}
                onPointerOut={onPick ? () => { document.body.style.cursor = '' } : undefined}>
                <mesh geometry={frameGeo} material={frameM} />
                <mesh position={[0, 0, 0.3]} material={pics[i]}><planeGeometry args={[BAY.w - 2 * BAY.rim, BAY.h - 2 * BAY.rim]} /></mesh>
              </group>
            )
          })}
        </group>
      </group>
      <pointLight position={[0, FLOOR_Y + 12, cz + 40]} color="#8fe8ff" intensity={low ? 900 : 1400} distance={150} decay={1.6} />
      <group ref={rod}>
        <mesh position={[0, FLOOR_Y + 18, cz]} material={reactorM}><cylinderGeometry args={[5.6, 5.6, 36, 28, 1, true]} /></mesh>
        <mesh position={[0, FLOOR_Y + 1.5, cz]} material={baseM}><cylinderGeometry args={[12, 14, 3, 32]} /></mesh>
        <group ref={rings} position={[0, FLOOR_Y + 17, cz]}>
          {ringMs.map((m, i) => <mesh key={i} material={m} rotation={[Math.PI / 2 + i * 0.12, 0, 0]}><torusGeometry args={[[10, 13, 16][i], 0.55, 8, low ? 40 : 72]} /></mesh>)}
        </group>
      </group>
      {dissolve && (<><Lever position={[LEVER.x, FLOOR_Y, LEVER.z]} onPull={handlePull} disabled={phase !== 'idle'} />{phase === 'invasion' && <Invasion />}</>)}
    </group>
  )
}

