import { Canvas, invalidate, useFrame, useThree } from '@react-three/fiber'
import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { COLORS, FOV, PLOT_MS, WARP_FOV, WARP_MS, isMobile, isModest, pace } from '../../config'
import { WARP_COLORS, engage, flight, pick } from '../../lib/flight'
import { getState, useStore } from '../../lib/store'
import { useReduced } from '../../lib/useReduced'
import { starPointFrag, starPointVert, streakFrag, streakVert } from '../../shaders/stars'
import { tunnelFrag, tunnelVert } from '../../shaders/wormhole'
import { nebulaFrag, nebulaVert } from '../../shaders/nebula'
import { hallFrag, worldVert } from '../../shaders/entry'
import { Ground, Sky, buildHull } from '../Entry/Models'
import { BrickHull } from '../Entry/Bricks'
import { BlackHole } from '../Entry/SkyBricks'
import { FLOOR_Y, PAL, SAUCER } from '../Entry/world'
import { BAY, Hall, hallPose, hallTurn } from '../Hall/Hall'
import { Galaxies, Planets, Traffic } from './Cosmos'

/** Bloom + chromatic aberration are desktop-only, so phones never download them. */
const Effects = lazy(() => import('./Effects'))

const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Shader materials are built directly (not through JSX props) so the shared uniform objects are used as-is. */
function sm(vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, o: THREE.ShaderMaterialParameters = {}) {
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, ...o })
}
const mouse = { x: 0, y: 0 }
const WHITE = new THREE.Color(1, 1, 1)

/** Shared uniforms, updated once per frame. */
function useUniforms() {
  return useMemo(() => ({ uTime: { value: 0 }, uWarp: { value: 0 }, uFlash: { value: 0 }, uWin: { value: new THREE.Vector4(0, 0, 0.3, 0.3) }, uGrow: { value: 0 }, uHole: { value: new THREE.Vector2(0.5, 0.5) }, uPull: { value: 0 }, uPx: { value: 1 }, uFwd: { value: new THREE.Vector3(0, 0, -1) },
    uColA: { value: new THREE.Color() }, uColB: { value: new THREE.Color() }, uColC: { value: new THREE.Color() } }), [])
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

function Tunnel({ u }: { u: U }) {
  const ref = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => { const g = new THREE.CylinderGeometry(70, 70, 3000, 56, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -1440); return g }, [])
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

/** The black hole, seen through the front viewport once it clears; when the jump starts the ship dives into it and the tunnel opens inside. */
const holeAt = (grow: number, out: THREE.Vector3) => { const e = (Math.min(1, grow / 3)) ** 2; return out.set(0, 80 - 30 * e, THREE.MathUtils.lerp(-1250, -420, e)) }
function Wormhole({ u }: { u: U }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    const k = Math.min(1, u.uGrow.value / 3), e = k * k
    if (g.current) holeAt(u.uGrow.value, g.current.position)
    g.current?.scale.setScalar(THREE.MathUtils.lerp(0.95, 3, e))
  })
  return <group ref={g}><BlackHole /></group>
}

/** The camera stands in the hall where the fly-in left it; runs the warp curve and opens the walls. */
function Flight({ u, reduced, open, eng, win, fade, ext }: { u: U; reduced: boolean; open: { value: number }; eng: { value: number }; win: { value: number }; fade: { value: number }; ext: { value: number } }) {
  const { camera, gl, size, invalidate: inv } = useThree()
  const cam = camera as THREE.PerspectiveCamera
  const push = useRef(0), lock = useRef(0), c4 = useMemo(() => new THREE.Vector3(), []), hv = useMemo(() => new THREE.Vector3(), []), hn = useMemo(() => new THREE.Vector3(), []), dl = useMemo(() => new THREE.Vector3(), []), dh = useMemo(() => new THREE.Vector3(), [])
  const idx = useStore((s) => s.idx)
  const phase = useStore((s) => s.phase)
  const shownColor = useRef(-1)
  const pose = useMemo(() => hallPose(size.width / size.height), [size])
  useEffect(() => {
    const move = (e: PointerEvent) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5 }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])
  useEffect(() => { u.uPx.value = gl.getPixelRatio() * Math.min(1.2, Math.max(0.6, size.height / 900)); inv() }, [gl, size, u, inv])
  useEffect(() => { inv() }, [idx, phase, reduced, inv])
  useFrame((state, dt) => {
    const now = performance.now(), s = getState()
    u.uTime.value = reduced ? 0 : state.clock.elapsedTime
    // this launch's tunnel colour: the pick, its neighbour on the colour wheel, and a pale tint of it (hex values used as written)
    if (shownColor.current !== flight.warpColor) {
      shownColor.current = flight.warpColor
      const a = u.uColA.value.setStyle(WARP_COLORS[flight.warpColor], THREE.LinearSRGBColorSpace), hsl = { h: 0, s: 0, l: 0 }
      a.getHSL(hsl, THREE.LinearSRGBColorSpace)
      u.uColB.value.setHSL((hsl.h + 0.07) % 1, 1, 0.55, THREE.LinearSRGBColorSpace)
      u.uColC.value.copy(a).lerp(WHITE, 0.72)
    }
    // Lock-on: every viewport but the front one vanishes, the walls open to space, the front picture clears to a window.
    // Jump: the camera drifts towards that window; the warp starts inside it and widens until it is the whole view.
    if (flight.snap) { flight.snap = false; push.current = 0; lock.current = 0; eng.value = 0; open.value = 0; win.value = 0; fade.value = 0; ext.value = 0 }   // a skip: straight back to the bridge at rest, no half-finished transition
    const t = now - flight.phaseAt
    let warp = 0, flash = 0, grow = 0, look = 0, pull = 0, lk = 0                       // look: the roller-coaster glances of the auto tour
    const p = Math.min(1, t / (PLOT_MS * pace.k))
    if (pace.k > 1 && s.phase === 'plotting') look = sstep(0, 0.2, p)
    if (s.phase === 'warping') {
      const k = Math.min(1, t / (WARP_MS * pace.k))
      if (pace.k > 1) look = 1 - sstep(0.6, 0.97, k)
      warp = sstep(0, 0.4, k) * (1 - sstep(0.94, 1, k) * 0.2); flash = sstep(0.86, 1, k); grow = 3 * sstep(0.3, 0.88, k); push.current = sstep(0, 0.9, k)
      pull = sstep(0.04, 0.82, k); lk = sstep(0, 0.4, k)               // the black hole takes hold: the view locks on to it, then it drags everything in
    } else if (s.phase === 'plotting' && !reduced) { warp = 0.06 * sstep(0.6, 1, p); push.current = 0 }
    else if (s.phase === 'inside' || s.phase === 'arrived') { grow = 3; push.current = 1 }
    else push.current = Math.max(0, push.current - dt * 1.2)
    lock.current = reduced ? 0 : s.phase === 'warping' ? lk : s.phase === 'inside' || s.phase === 'arrived' ? 1 : Math.max(0, lock.current - dt * 1.5)
    u.uPull.value = reduced ? 0 : pull
    flight.warp = warp; u.uWarp.value = warp; u.uFlash.value = flash; u.uGrow.value = grow
    const ease = (v: { value: number }, to: number) => { v.value = reduced ? 0 : s.phase === 'plotting' ? to : s.phase === 'idle' ? Math.max(0, v.value - dt * 1.5) : 1 }
    ease(eng, sstep(0.05, 0.55, p)); ease(open, sstep(0.35, 0.9, p)); ease(win, sstep(0.7, 1, p))
    // what the opening walls show: the land the saucer stands on, seen out of its rear. The jump then pulls the view into the wormhole and the land is gone.
    ext.value = reduced ? 0 : s.phase === 'plotting' ? (open.value > 0.02 ? 1 : 0) : s.phase === 'warping' ? 1 - sstep(0.3, 0.55, Math.min(1, t / (WARP_MS * pace.k))) : 0
    // the rest of the ship crumbles away as the jump stretches the view
    fade.value = reduced ? 0 : s.phase === 'warping' ? sstep(0.05, 0.6, Math.min(1, t / (WARP_MS * pace.k))) : s.phase === 'inside' || s.phase === 'arrived' ? 1 : s.phase === 'idle' ? Math.max(0, fade.value - dt * 1.5) : 0
    cam.position.copy(pose.pos); cam.position.z -= push.current * 62
    // lock-on: the view swings round until the black hole sits dead centre, so the tunnel opens exactly on it
    holeAt(grow, hv)
    dl.copy(pose.look).sub(cam.position).normalize(); dh.copy(hv).sub(cam.position).normalize()
    cam.lookAt(c4.copy(cam.position).addScaledVector(dl.lerp(dh, 0.9 * lock.current).normalize(), 100))
    if (!reduced) {                                                  // bridge sway, mouse look, jump shake
      const sw = state.clock.elapsedTime
      cam.rotateX(Math.sin(sw * 0.31) * 0.004 - mouse.y * 0.05 + (Math.random() - 0.5) * 0.012 * warp)
      cam.rotateY(Math.cos(sw * 0.23) * 0.005 - mouse.x * 0.07 + (Math.random() - 0.5) * 0.012 * warp)
      cam.rotateZ((Math.random() - 0.5) * 0.02 * warp)
      if (look > 0) {                                                // swing out to look around the bay, banking into each turn, then settle on the window
        const yaw = Math.sin(sw * 0.55) * 0.5 + Math.sin(sw * 1.1 + 1) * 0.12
        cam.rotateY(yaw * look)
        cam.rotateX((Math.sin(sw * 0.43 + 0.8) * 0.2 - 0.04) * look)
        cam.rotateZ((-Math.cos(sw * 0.55) * 0.16 - yaw * 0.12) * look)
      }
    }
    const fov = pose.fov + WARP_FOV * warp
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix() }
    cam.getWorldDirection(u.uFwd.value)

    // Where the front viewport is on screen: the warp mask follows it, and so do the lock brackets.
    cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    hn.copy(hv).project(cam); u.uHole.value.set(hn.x * 0.5 + 0.5, hn.y * 0.5 + 0.5)
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9
    for (let k = 0; k < 4; k++) {
      c4.set(k & 1 ? BAY.w / 2 : -BAY.w / 2, FLOOR_Y + BAY.y + (k & 2 ? BAY.h / 2 : -BAY.h / 2), SAUCER.cz - BAY.r).project(cam)
      x0 = Math.min(x0, c4.x); x1 = Math.max(x1, c4.x); y0 = Math.min(y0, c4.y); y1 = Math.max(y1, c4.y)
    }
    // the warp's mouth starts as the picture window and, as the lock tightens, closes down onto the black hole and opens from there
    const L = lock.current, mix = THREE.MathUtils.lerp
    u.uWin.value.set(mix((x0 + x1) / 2, hn.x, L), mix((y0 + y1) / 2, hn.y, L), mix((x1 - x0) / 2 * 0.97, 0.05, L), mix((y1 - y0) / 2 * 0.97, 0.05 * size.width / size.height, L))
    const rt = flight.reticle, host = rt?.offsetParent as HTMLElement | null
    if (rt && host) {
      const cr = gl.domElement.getBoundingClientRect(), hr = host.getBoundingClientRect()
      rt.style.left = cr.left - hr.left + ((x0 + x1) / 4 + 0.5) * cr.width + 'px'
      rt.style.top = cr.top - hr.top + (0.5 - (y0 + y1) / 4) * cr.height + 'px'
      rt.style.width = (x1 - x0) / 2 * cr.width + 'px'; rt.style.height = (y1 - y0) / 2 * cr.height + 'px'
      rt.style.opacity = hallTurn.d > 0.05 || win.value > 0.5 ? '0' : ''               // hidden while the ring is still turning to the chosen viewport
    }
  })
  return null
}

/** The ship's hull from inside; its shutters open with `open`. */
function Walls({ u, open, fade, low }: { u: U; open: { value: number }; fade: { value: number }; low: boolean }) {
  const bricks = useRef<THREE.Group>(null)
  useFrame(() => { const b = bricks.current; if (b) { b.position.y = open.value * 220; b.visible = open.value < 0.95 } })   // the brick lining lifts away
  const geo = useMemo(() => buildHull(240), [])
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: hallFrag, side: THREE.BackSide, uniforms: { uTime: u.uTime, uOpen: open, uFade: fade, uCz: { value: SAUCER.cz } } }), [u, open, fade])
  return (
    <>
      {/* lit as in the fly-in, so the two match */}
      <fog attach="fog" args={[PAL.fog, 150, 1500]} />
      <hemisphereLight args={['#8a6fd0', '#b8683e', 1.25]} />
      <directionalLight position={[-190, 150, 260]} color="#fff1de" intensity={2.4} />
      <directionalLight position={[160, 90, -300]} color="#6fc8ff" intensity={0.9} />
      <group ref={bricks}><BrickHull low={low} /></group>
      <mesh geometry={geo} material={mat} position={[0, 0, SAUCER.cz]} />
    </>
  )
}

/** The land and sky behind the saucer, as the opening scene shows them: seen out of the ship's rear when the walls open (the hall looks towards -z, away from the ramp and the logo). */
function Exterior({ ext, low }: { ext: { value: number }; low: boolean }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (g.current) g.current.visible = ext.value > 0.01 })
  return <group ref={g} visible={false}><Sky /><Ground low={low} /></group>
}

/** Deep space (nebula, galaxies, planets): switched off while the exterior is shown. */
function Space({ ext, children }: { ext: { value: number }; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (g.current) g.current.visible = ext.value < 0.5 })
  return <group ref={g}>{children}</group>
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
  const ext = useMemo(() => ({ value: 0 }), []), open = useMemo(() => ({ value: 0 }), []), eng =useMemo(() => ({ value: 0 }), []), win = useMemo(() => ({ value: 0 }), []), fade = useMemo(() => ({ value: 0 }), [])
  const mob = isMobile(), modest = isModest()
  const count = mob || low ? 700 : modest ? 1100 : 1900
  // a click on a viewport: the front one engages; another one is turned to the front first
  const choose = (i: number) => {
    if (getState().phase !== 'idle') return
    if (i === getState().idx) engage()
    else { pick(i); window.setTimeout(engage, 700) }
  }
  return (
    <>
      <Flight u={u} reduced={reduced} open={open} eng={eng} win={win} fade={fade} ext={ext} />
      <Walls u={u} open={open} fade={fade} low={mob || low} />
      <Hall u={u} low={mob || low} eng={eng} win={win} fade={fade} onPick={choose} />
      {!low ? <Watchdog onSlow={onSlow} /> : null}
      <Space ext={ext}><Nebula u={u} octaves={mob || low ? 2 : 4} /></Space>
      <Exterior ext={ext} low={mob || low} />
      <Wormhole u={u} />
      <Space ext={ext}><Galaxies u={u} /><Planets u={u} octaves={mob || low ? 2 : 3} /></Space>
      <Stars u={u} count={count} />
      {!reduced ? <Traffic u={u} /> : null}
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
  const live = onScreen && phase !== 'arrived' && phase !== 'inside' && !reduced
  return (
    <Canvas
      flat
      frameloop={live ? 'always' : 'demand'}
      dpr={low ? 1 : mob ? [1, 1.4] : [1, Math.min(window.devicePixelRatio || 1, 2)]}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      camera={{ fov: FOV, near: 1, far: 8000, position: [0, 0, 0] }}
      style={{ position: 'absolute', inset: 0 }}
      onCreated={({ gl }) => gl.setClearColor('#000000', 1)}
      aria-hidden="true"
    >
      <Content low={low} reduced={reduced} onSlow={() => setLow(true)} />
    </Canvas>
  )
}
