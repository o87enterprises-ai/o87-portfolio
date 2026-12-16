import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { isCoarse, isMobile, isModest, prefersReduced } from '../../config'
import { entry } from '../../lib/entry'
import { scrollToId } from '../../lib/scroll'
import { Blob, Ground, Logo, Saucer, Sky } from './Models'
import { SkyBricks } from './SkyBricks'
import { Tagline } from './Tagline'
import { buildMosaic, type Mosaic } from './mosaic'
import { BASE, FLOOR_Y, PAL, PILOT, SAUCER, rampY, smoothstep, terrain } from './world'

const EntryFx = lazy(() => import('./EntryEffects'))
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/** Only for visitors who have not just come back from a project, and who have not asked for less motion. */
function wanted() {
  if (typeof window === 'undefined' || prefersReduced()) return false
  try { return !sessionStorage.getItem('o87:return') } catch { return true }
}

type Ui = { hint: HTMLElement | null; fade: HTMLElement | null }

/**
 * The camera. Scrolling is the throttle: the camera flies from a low shot of the brick o87 logo, through the lower loop of
 * the 8 and up the ramp into the saucer parked behind it. The mouse (or a sideways drag) turns the view the whole way.
 */
function Rig({ gate, m, getP, ui, u, ready }: { gate: THREE.Vector3; m: Mosaic; getP: () => number; ui: Ui; u: { uTime: { value: number } }; ready: () => void }) {
  const { camera, size } = useThree()
  const cam = camera as THREE.PerspectiveCamera
  const aspect = size.width / size.height
  const look = useRef({ tx: 0, ty: 0, x: 0, y: 0, p: 0, first: true }).current

  const path = useMemo(() => {
    const W = m.maxX - m.minX                                               // width of the logo in studs
    const f = THREE.MathUtils.lerp(0.8, 0.42, smoothstep(0.6, 1.5, aspect)) // share of the screen it fills at the start
    // Tall screens get a wider lens and stand further back, so the whole saucer is in frame from the first shot.
    const tall = 1 - smoothstep(0.75, 1.25, aspect)
    const fov0 = THREE.MathUtils.lerp(46, 60, tall)
    const half = Math.tan((fov0 * Math.PI) / 360) * aspect
    const d0 = Math.max(clamp(W / f / 2 / half, 120, 340), SAUCER.cz + (SAUCER.R * 1.08) / half)
    const hy = m.holeY, cx = (m.minX + m.maxX) / 2          // the logo's own centre, left of the hole
    const legs = rampY(PILOT.z) + 9 * PILOT.s                // between the pilot's legs, under the hips
    const y0 = THREE.MathUtils.lerp(46, 92, tall)            // high enough to see the pilot over the logo
    const key: { p: number; v: THREE.Vector3 }[] = [
      { p: 0.0, v: new THREE.Vector3(cx, y0, d0) },
      { p: 0.27, v: new THREE.Vector3(cx * 0.35, 20, Math.min(d0 * 0.3, 70)) },
      { p: 0.4, v: new THREE.Vector3(0, hy - 0.8, 12) },
      { p: 0.47, v: new THREE.Vector3(0, hy, -1.5) },
      { p: 0.55, v: new THREE.Vector3(0, legs - 1, -12) },
      { p: 0.62, v: new THREE.Vector3(0, legs, PILOT.z) },
      { p: 0.68, v: new THREE.Vector3(0, FLOOR_Y + 2, -34) },
      { p: 0.75, v: new THREE.Vector3(0, FLOOR_Y + 3.4, -44) },
      { p: 0.87, v: new THREE.Vector3(0, FLOOR_Y + 5, -90) },
      { p: 1.0, v: new THREE.Vector3(0, FLOOR_Y + 5.5, SAUCER.cz + 34) },
    ]
    gate.copy(key[1].v)                                     // the tagline hangs here, so the camera flies through it
    const curve = new THREE.CatmullRomCurve3(key.map((k) => k.v), false, 'centripetal')
    const cum = [0]; for (let i = 1; i < key.length; i++) cum.push(cum[i - 1] + key[i].v.distanceTo(key[i - 1].v))
    const us = cum.map((c) => c / cum[cum.length - 1])
    const mapP = (p: number) => {
      for (let i = 1; i < key.length; i++) if (p <= key[i].p) return THREE.MathUtils.lerp(us[i - 1], us[i], (p - key[i - 1].p) / (key[i].p - key[i - 1].p))
      return 1
    }
    return { curve, mapP, fov0, tall, logoC: new THREE.Vector3(cx, (BASE + m.maxY) / 2 + 4 * tall, 0), holeC: new THREE.Vector3(0, hy, -1.5), pilotC: new THREE.Vector3(0, legs + 4, PILOT.z - 10), doorC: new THREE.Vector3(0, FLOOR_Y + 9, -75) }
  }, [m, aspect])

  useEffect(() => {
    let x0 = 0, y0 = 0
    const down = (e: PointerEvent) => { x0 = e.clientX; y0 = e.clientY }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') { look.tx = e.clientX / innerWidth - 0.5; look.ty = e.clientY / innerHeight - 0.5 }
      else { look.tx = clamp((e.clientX - x0) / (innerWidth * 0.7), -0.5, 0.5); look.ty = clamp((e.clientY - y0) / (innerHeight * 0.7), -0.5, 0.5) }
    }
    const end = (e: PointerEvent) => { if (e.pointerType !== 'mouse') { look.tx = 0; look.ty = 0 } }
    window.addEventListener('pointerdown', down, { passive: true }); window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', end, { passive: true }); window.addEventListener('pointercancel', end, { passive: true })
    return () => { window.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end) }
  }, [look])

  const tgt = useMemo(() => new THREE.Vector3(), []), ahead = useMemo(() => new THREE.Vector3(), []), pos = useMemo(() => new THREE.Vector3(), [])
  useFrame((state, dt) => {
    const p0 = getP()
    if (look.first) { look.p = p0; look.first = false; ready() }
    look.p += (p0 - look.p) * (1 - Math.exp(-Math.min(dt, 0.1) * 5.5))          // the scroll is eased, never snapped
    const p = look.p
    entry.p = p
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4)
    look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k
    u.uTime.value = state.clock.elapsedTime

    const uu = path.mapP(p)
    path.curve.getPointAt(uu, pos)
    path.curve.getTangentAt(Math.min(uu, 0.999), ahead).multiplyScalar(40).add(pos)
    tgt.copy(path.logoC).lerp(path.holeC, smoothstep(0.04, 0.38, p)).lerp(path.pilotC, smoothstep(0.44, 0.54, p)).lerp(path.doorC, smoothstep(0.63, 0.7, p)).lerp(ahead, smoothstep(0.72, 0.83, p))
    const free = 1 - 0.85 * smoothstep(0.3, 0.4, p) * (1 - smoothstep(0.66, 0.72, p))     // keep clear of the logo hole and the pilot's legs
    const amp = THREE.MathUtils.lerp(5, 2.2, smoothstep(0, 0.3, p)) * free
    pos.x += look.x * amp; pos.y -= look.y * amp * 0.5
    pos.y = Math.max(pos.y, terrain(pos.x, pos.z) + 2.5)
    cam.position.copy(pos); cam.lookAt(tgt)
    cam.rotateY(-look.x * 0.5); cam.rotateX(-look.y * 0.3)
    const t = state.clock.elapsedTime
    cam.rotateZ(Math.sin(t * 0.4) * 0.004); cam.rotateY(Math.sin(t * 0.27) * 0.004)
    const fov = THREE.MathUtils.lerp(path.fov0, 64, smoothstep(0.1, 0.5, p)) - 4 * smoothstep(0.6, 0.9, p) + 14 * path.tall * smoothstep(0.42, 0.52, p) * (1 - smoothstep(0.64, 0.72, p))
    if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix() }

    const h = ui.hint; if (h) h.style.opacity = String(1 - smoothstep(0, 0.04, p))
    const fd = ui.fade
    if (fd) {
      const flash = smoothstep(0.9, 0.95, p) * (1 - smoothstep(0.955, 1, p))           // a flash of reactor light, then dark
      fd.style.opacity = String(smoothstep(0.88, 0.955, p))
      fd.style.background = `rgb(${Math.round(flash * 190)},${Math.round(flash * 250)},${Math.round(flash * 255)})`
    }
  })
  return null
}

function Content({ m, low, fx, u, getP, ui, ready }: { m: Mosaic; low: boolean; fx: boolean; u: { uTime: { value: number } }; getP: () => number; ui: Ui; ready: () => void }) {
  const gate = useMemo(() => new THREE.Vector3(), [])
  return (
    <>
      <fog attach="fog" args={[PAL.fog, 150, 1500]} />
      <hemisphereLight args={['#8a6fd0', '#b8683e', 1.25]} />
      <directionalLight position={[-190, 150, 260]} color="#fff1de" intensity={2.4} />
      <directionalLight position={[160, 90, -300]} color="#6fc8ff" intensity={0.9} />
      <Rig gate={gate} m={m} getP={getP} ui={ui} u={u} ready={ready} />
      <Sky />
      <SkyBricks />
      <Ground low={low} />
      <Blob x={0} z={SAUCER.cz} w={SAUCER.R * 2.5} d={SAUCER.R * 2.5} amt={0.6} />
      <Blob x={9} z={-14} w={120} d={40} amt={0.4} />
      <Logo m={m} />
      <Tagline gate={gate} />
      <Saucer u={u} low={low} />
      {fx ? <Suspense fallback={null}><EntryFx /></Suspense> : null}
    </>
  )
}

/** The opening scene: a tall scroll section with the 3D shot pinned in it. Scroll = fly. */
export function Entry() {
  const [on] = useState(wanted)
  const [m, setM] = useState<Mosaic | null>(null)
  const [ok, setOk] = useState(true)
  const [live, setLive] = useState(true)
  const [shown, setShown] = useState(false)
  const [low, setLow] = useState(false)
  const sec = useRef<HTMLElement>(null), hint = useRef<HTMLDivElement>(null), fade = useRef<HTMLDivElement>(null)
  const u = useMemo(() => ({ uTime: { value: 0 } }), [])
  const mob = isMobile(), modest = isModest()

  useEffect(() => {
    if (!on) return
    entry.present = true
    let dead = false
    buildMosaic().then((r) => { if (!dead) setM(r) }).catch(() => { if (!dead) { setOk(false); entry.present = false } })
    return () => { dead = true; entry.present = false }
  }, [on])
  useEffect(() => {
    const el = sec.current
    if (!el || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((e) => setLive(e[0].isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [on, ok])

  const getP = () => {
    const el = sec.current
    if (!el) return 0
    const r = el.getBoundingClientRect(), range = r.height - (el.firstElementChild as HTMLElement).offsetHeight
    return range > 0 ? clamp(-r.top / range, 0, 1) : 0
  }
  const ui = useMemo<Ui>(() => ({ get hint() { return hint.current }, get fade() { return fade.current } }), [])
  if (!on || !ok) return null
  const fx = !mob && !modest && !low
  return (
    <section className="entry" id="entry" ref={sec} aria-label="Opening scene: scroll to fly through the o87 logo into the ship">
      <div className="entry__pin">
        {m ? (
          <Canvas
            flat
            frameloop="never"
            dpr={mob ? [1, 1.5] : [1, Math.min(window.devicePixelRatio || 1, 2)]}
            gl={{ antialias: !fx, alpha: false, powerPreference: 'high-performance' }}
            camera={{ fov: 46, near: 0.5, far: 6000, position: [0, 9, 150] }}
            style={{ position: 'absolute', inset: 0 }}
            onCreated={({ gl }) => gl.setClearColor(PAL.fog, 1)}
            aria-hidden="true"
          >
            <Content m={m} low={low || mob} fx={fx} u={u} getP={getP} ui={ui} ready={() => setShown(true)} />
            <Watchdog onSlow={() => setLow(true)} />
            {live ? <Pace /> : null}
          </Canvas>
        ) : null}
        <div className={'entry__boot' + (shown ? ' off' : '')} aria-hidden="true" />
        <div className="entry__fade" ref={fade} aria-hidden="true" />
        <div className="entry__hint" ref={hint} aria-hidden="true">
          <span>{isCoarse() ? 'Swipe up to enter' : 'Scroll to enter'}</span>
          <svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg>
          <em>{isCoarse() ? 'drag sideways to look' : 'move the mouse to look'}</em>
        </div>
        <button type="button" className="entry__skip" onClick={() => scrollToId('bridge')}>Skip ▸</button>
      </div>
    </section>
  )
}

/** Full frame rate while the visitor is scrolling or looking about, 30 a second otherwise: easier on phones. */
function Pace() {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    let id = 0, last = 0, busy = performance.now() + 1500
    const poke = () => { busy = performance.now() + 1200 }
    const events = ['scroll', 'pointermove', 'pointerdown', 'touchmove', 'wheel', 'resize']
    events.forEach((e) => window.addEventListener(e, poke, { passive: true }))
    const tick = (now: number) => {
      id = requestAnimationFrame(tick)
      if (now < busy || now - last >= 1000 / 30 - 2) { last = now; advance(now / 1000) }
    }
    id = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(id); events.forEach((e) => window.removeEventListener(e, poke)) }
  }, [advance])
  return null
}

/** Drops the post-processing pass when frames stay slower than about 24fps. */
function Watchdog({ onSlow }: { onSlow: () => void }) {
  const acc = useRef({ n: 0, t: 0 })
  useFrame((_, dt) => {
    if (dt > 0.25) return
    const a = acc.current; a.n++; a.t += dt
    if (a.n >= 90) { if (a.t / a.n > 1 / 24) onSlow(); a.n = 0; a.t = 0 }
  })
  return null
}

