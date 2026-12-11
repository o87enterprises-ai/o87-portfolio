import { Canvas, invalidate, useFrame, useThree } from '@react-three/fiber'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { COLORS, FOV, PLOT_MS, WARP_FOV, WARP_MS, isMobile, isModest } from '../../config'
import { WORKS } from '../../data/works'
import { TARGETS, flight } from '../../lib/flight'
import { getState, useStore } from '../../lib/store'
import { useReduced } from '../../lib/useReduced'
import { beaconFrag, beaconVert, starPointFrag, starPointVert, streakFrag, streakVert } from '../../shaders/stars'
import { holoFrag, holoVert, tunnelFrag, tunnelVert } from '../../shaders/wormhole'
import { nebulaFrag, nebulaVert } from '../../shaders/nebula'

/** Bloom + chromatic aberration are desktop-only, so phones never download them. */
const Effects = lazy(() => import('./Effects'))

const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Shader materials are built directly (not through JSX props) so the shared uniform objects are used as-is. */
function sm(vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, o: THREE.ShaderMaterialParameters = {}) {
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, ...o })
}
const tmp = new THREE.Vector3()
const mat = new THREE.Matrix4()
const qTarget = new THREE.Quaternion()
const up = new THREE.Vector3(0, 1, 0)
const origin = new THREE.Vector3()
const mouse = { x: 0, y: 0 }

/** Shared uniforms, updated once per frame. */
function useUniforms() {
  return useMemo(() => ({ uTime: { value: 0 }, uWarp: { value: 0 }, uFlash: { value: 0 }, uPx: { value: 1 }, uFwd: { value: new THREE.Vector3(0, 0, -1) } }), [])
}
type U = ReturnType<typeof useUniforms>

function Stars({ u, count }: { u: U; count: number }) {
  const { points, lines } = useMemo(() => {
    const pos = new Float32Array(count * 3), size = new Float32Array(count), seed = new Float32Array(count), tint = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const z = Math.random() * 2 - 1, a = Math.random() * 6.2832, r = Math.sqrt(1 - z * z), d = 700 + Math.random() * 2600
      pos.set([r * Math.cos(a) * d, z * d, r * Math.sin(a) * d], i * 3)
      size[i] = 5 + Math.pow(Math.random(), 5) * 20; seed[i] = Math.random()
      c.setHSL(Math.random() < 0.7 ? 0.55 + Math.random() * 0.1 : 0.08 + Math.random() * 0.05, 0.5, 0.78)
      tint.set([c.r, c.g, c.b], i * 3)
    }
    const p = new THREE.BufferGeometry()
    p.setAttribute('position', new THREE.BufferAttribute(pos, 3)); p.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    p.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); p.setAttribute('aTint', new THREE.BufferAttribute(tint, 3))
    const l = new THREE.BufferGeometry()
    const lp = new Float32Array(count * 6), le = new Float32Array(count * 2), ls = new Float32Array(count * 2), lt = new Float32Array(count * 6)
    for (let i = 0; i < count; i++) {
      lp.set(pos.subarray(i * 3, i * 3 + 3), i * 6); lp.set(pos.subarray(i * 3, i * 3 + 3), i * 6 + 3)
      le[i * 2] = 0; le[i * 2 + 1] = 1; ls[i * 2] = ls[i * 2 + 1] = seed[i]
      lt.set(tint.subarray(i * 3, i * 3 + 3), i * 6); lt.set(tint.subarray(i * 3, i * 3 + 3), i * 6 + 3)
    }
    l.setAttribute('position', new THREE.BufferAttribute(lp, 3)); l.setAttribute('aEnd', new THREE.BufferAttribute(le, 1))
    l.setAttribute('aSeed', new THREE.BufferAttribute(ls, 1)); l.setAttribute('aTint', new THREE.BufferAttribute(lt, 3))
    return { points: p, lines: l }
  }, [count])
  const lineRef = useRef<THREE.LineSegments>(null)
  const pointMat = useMemo(() => sm(starPointVert, starPointFrag, u, { blending: THREE.AdditiveBlending }), [u])
  const lineMat = useMemo(() => sm(streakVert, streakFrag, u, { blending: THREE.AdditiveBlending }), [u])
  useFrame(() => { if (lineRef.current) lineRef.current.visible = u.uWarp.value > 0.01 })
  return (
    <>
      <points geometry={points} material={pointMat} frustumCulled={false} />
      <lineSegments ref={lineRef} geometry={lines} material={lineMat} frustumCulled={false} visible={false} />
    </>
  )
}

function Nebula({ u, octaves }: { u: U; octaves: number }) {
  const mat = useMemo(() => sm(nebulaVert, nebulaFrag, u, { defines: { OCT: octaves }, side: THREE.BackSide, transparent: false }), [u, octaves])
  return (
    <mesh frustumCulled={false} renderOrder={-10} material={mat}>
      <sphereGeometry args={[4200, 24, 16]} />
    </mesh>
  )
}

/** One beacon per project; the selected one burns amber. */
function Beacons({ u, idx }: { u: U; idx: number }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(TARGETS.length * 3)
    TARGETS.forEach((t, i) => pos.set([t.pos.x, t.pos.y, t.pos.z], i * 3))
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(TARGETS.length).fill(46), 1))
    g.setAttribute('aOn', new THREE.BufferAttribute(new Float32Array(TARGETS.length), 1))
    return g
  }, [])
  const mat = useMemo(() => sm(beaconVert, beaconFrag, u, { depthTest: false, blending: THREE.AdditiveBlending }), [u])
  useEffect(() => {
    const on = geo.getAttribute('aOn') as THREE.BufferAttribute
    for (let i = 0; i < TARGETS.length; i++) on.setX(i, i === idx ? 1 : 0)
    on.needsUpdate = true; invalidate()
  }, [geo, idx])
  return (
    <points geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />
  )
}

const texCache = new Map<string, THREE.Texture>()
function loadTex(url: string, done: (t: THREE.Texture) => void) {
  const hit = texCache.get(url)
  if (hit) { done(hit); return }
  new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; texCache.set(url, t); done(t) })
}

/** The selected target: a wireframe world, a slow ring, and a holographic projection of the project. */
function Hologram({ u, idx, reduced }: { u: U; idx: number; reduced: boolean }) {
  const group = useRef<THREE.Group>(null), world = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null)
  const holoU = useMemo(() => ({ uMap: { value: null as THREE.Texture | null }, uTime: u.uTime, uHas: { value: 0 }, uIn: { value: 0 } }), [u])
  const holoMat = useMemo(() => sm(holoVert, holoFrag, holoU, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), [holoU])
  const born = useRef(0)
  const t = TARGETS[idx], w = WORKS[idx]
  const size = t.dist * (isMobile() ? 0.42 : 0.36)
  useEffect(() => {
    born.current = performance.now(); holoU.uHas.value = 0; holoU.uIn.value = reduced ? 1 : 0
    let live = true
    if (w.img) loadTex(w.img, (tex) => { if (live) { holoU.uMap.value = tex; holoU.uHas.value = 1; invalidate() } })
    invalidate()
    return () => { live = false }
  }, [idx, w.img, holoU, reduced])
  useFrame((_, dt) => {
    const g = group.current; if (!g) return
    g.position.copy(t.pos); g.lookAt(origin)
    if (!reduced) {
      holoU.uIn.value = sstep(0, 900, performance.now() - born.current) * (1 - sstep(0.5, 1, u.uWarp.value))
      if (world.current) world.current.rotation.y += dt * 0.12
      if (ring.current) ring.current.rotation.z += dt * 0.25
    }
  })
  return (
    <group ref={group}>
      <mesh>
        <planeGeometry args={[size, size * 0.5625]} />
        <primitive object={holoMat} attach="material" />
      </mesh>
      <mesh ref={world} position={[size * 0.68, size * 0.2, -size * 0.4]}>
        <icosahedronGeometry args={[size * 0.2, 2]} />
        <meshBasicMaterial color={COLORS.cyan} wireframe transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={ring} rotation={[1.15, 0.2, 0]} position={[size * 0.68, size * 0.2, -size * 0.4]}>
        <torusGeometry args={[size * 0.3, size * 0.003, 6, 120]} />
        <meshBasicMaterial color={COLORS.amber} transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}

function Tunnel({ u }: { u: U }) {
  const ref = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => { const g = new THREE.CylinderGeometry(70, 70, 3000, 56, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -1500); return g }, [])
  const mat = useMemo(() => sm(tunnelVert, tunnelFrag, u, { side: THREE.BackSide, depthTest: false, blending: THREE.AdditiveBlending }), [u])
  const { camera } = useThree()
  useFrame(() => {
    const m = ref.current; if (!m) return
    m.visible = u.uWarp.value > 0.01 || u.uFlash.value > 0
    m.position.copy(camera.position); m.quaternion.copy(camera.quaternion)
  })
  return (
    <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={20} visible={false} />
  )
}

/** Ship motion: turn to face the target, project it to the screen for the HUD, and run the warp curve. */
function Flight({ u, reduced }: { u: U; reduced: boolean }) {
  const { camera, gl, size, invalidate: inv } = useThree()
  const cam = camera as THREE.PerspectiveCamera
  const idx = useStore((s) => s.idx)
  const phase = useStore((s) => s.phase)
  const snapped = useRef(false), base = useRef(new THREE.Quaternion()).current
  useEffect(() => {
    const move = (e: PointerEvent) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5 }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])
  useEffect(() => { u.uPx.value = gl.getPixelRatio() * Math.min(1.2, Math.max(0.6, size.height / 900)); inv() }, [gl, size, u, inv])
  useEffect(() => { inv() }, [idx, reduced, inv])
  useFrame((state, dt) => {
    const now = performance.now(), s = getState()
    u.uTime.value = reduced ? 0 : state.clock.elapsedTime
    // warp curve
    const t = (now - flight.phaseAt)
    let warp = 0, flash = 0
    if (s.phase === 'warping') { const k = Math.min(1, t / WARP_MS); warp = sstep(0, 0.32, k) * (1 - sstep(0.94, 1, k) * 0.2); flash = sstep(0.86, 1, k) }
    else if (s.phase === 'plotting' && !reduced) warp = 0.06 * sstep(0.6, 1, Math.min(1, t / PLOT_MS))
    flight.warp = warp; u.uWarp.value = warp; u.uFlash.value = flash
    // turn to face the target
    const tg = TARGETS[s.idx]
    mat.lookAt(origin, tg.dir, up); qTarget.setFromRotationMatrix(mat)
    if (reduced || !snapped.current) { base.copy(qTarget); snapped.current = true }
    else base.slerp(qTarget, 1 - Math.exp(-dt * (s.phase === 'idle' ? 2.4 : 5)))
    cam.quaternion.copy(base)
    if (!reduced) {                                                  // bridge sway, mouse look, jump shake
      const sw = state.clock.elapsedTime
      cam.rotateX(Math.sin(sw * 0.31) * 0.004 - mouse.y * 0.05 + (Math.random() - 0.5) * 0.012 * warp)
      cam.rotateY(Math.cos(sw * 0.23) * 0.005 - mouse.x * 0.07 + (Math.random() - 0.5) * 0.012 * warp)
      cam.rotateZ((Math.random() - 0.5) * 0.02 * warp)
    }
    const fov = FOV + WARP_FOV * warp
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix() }
    cam.getWorldDirection(u.uFwd.value)
    // HUD brackets follow the target on screen
    const r = flight.reticle
    if (r) {
      tmp.copy(tg.pos).project(cam)
      const on = tmp.z < 1 && Math.abs(tmp.x) < 1.15 && Math.abs(tmp.y) < 1.15 && s.phase !== 'warping' && s.phase !== 'arrived'
      const x = (tmp.x * 0.5 + 0.5) * size.width, y = (-tmp.y * 0.5 + 0.5) * size.height
      r.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`
      r.style.opacity = on ? '1' : '0'
      const c = flight.course
      if (c) { c.setAttribute('x2', String(x)); c.setAttribute('y2', String(y)); c.setAttribute('x1', String(size.width / 2)); c.setAttribute('y1', String(size.height)) }
    }
  })
  useEffect(() => { inv() }, [phase, inv])
  return null
}

/** Drops to the light renderer when frames stay slower than ~24fps. */
function Watchdog({ onSlow }: { onSlow: () => void }) {
  const acc = useRef({ n: 0, t: 0 })
  useFrame((_, dt) => {
    const a = acc.current
    if (dt > 0.25) return                       // tab was in the background
    a.n++; a.t += dt
    if (a.n >= 120) { if (a.t / a.n > 1 / 24) onSlow(); a.n = 0; a.t = 0 }
  })
  return null
}

function Content({ low, reduced, onSlow }: { low: boolean; reduced: boolean; onSlow: () => void }) {
  const u = useUniforms()
  const idx = useStore((s) => s.idx)
  const mob = isMobile(), modest = isModest()
  const count = mob || low ? 700 : modest ? 1100 : 1900
  return (
    <>
      <Flight u={u} reduced={reduced} />
      {!low ? <Watchdog onSlow={onSlow} /> : null}
      <Nebula u={u} octaves={mob || low ? 2 : 4} />
      <Stars u={u} count={count} />
      <Beacons u={u} idx={idx} />
      <Hologram u={u} idx={idx} reduced={reduced} />
      <Tunnel u={u} />
      {!mob && !low ? <Suspense fallback={null}><Effects u={u} /></Suspense> : null}
    </>
  )
}

/** The window onto space. Renders only while on screen, and not at all while a project is revealed. */
export function Scene({ stage }: { stage: HTMLElement | null }) {
  const mob = isMobile()
  const reduced = useReduced()
  const phase = useStore((s) => s.phase)
  const [onScreen, setOnScreen] = useState(true)
  const [low, setLow] = useState(false)
  useEffect(() => {
    if (!stage || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((e) => setOnScreen(e[0].isIntersecting))
    io.observe(stage)
    return () => io.disconnect()
  }, [stage])
  const live = onScreen && phase !== 'arrived' && !reduced
  return (
    <Canvas
      flat
      frameloop={live ? 'always' : 'demand'}
      dpr={low ? 1 : mob ? [1, 1.4] : [1, Math.min(window.devicePixelRatio || 1, 2)]}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      camera={{ fov: FOV, near: 1, far: 8000, position: [0, 0, 0] }}
      style={{ position: 'absolute', inset: 0 }}
      onCreated={({ gl }) => gl.setClearColor(COLORS.background, 1)}
      aria-hidden="true"
    >
      <Content low={low} reduced={reduced} onSlow={() => setLow(true)} />
    </Canvas>
  )
}
