import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { isCoarse, isMobile, isModest, prefersReduced } from '../../config'
import { entry, navIn } from '../../lib/entry'
import { FullScreenButton } from '../../lib/fullscreen'
import { PauseMenu } from './PauseMenu'
import { TourGate } from './TourGate'
import { NavPad } from './NavPad'
import { jumpFromWalk, teleportToOffer } from '../../lib/flight'
import { HallTouch, bayPoint } from './HallTouch'
import { jumpToY } from '../../lib/scroll'
import { getInvasion, resetInvasion, shiftTimers } from '../../lib/invasion'
import { getState, setState } from '../../lib/store'
import { hallPose, LEVER } from '../Hall/Hall'
import { Blob, Ground, Logo, Saucer, Sky } from './Models'
import { SkyBricks } from './SkyBricks'
import { Radiation } from './Radiation'
import { Tagline } from './Tagline'
import { buildMosaic, type Mosaic } from './mosaic'
import { BASE, FLOOR_Y, LOGO_Z, PAL, PILOT, RAMP, SAUCER, rampY, smoothstep, terrain } from './world'

const EntryFx = lazy(() => import('./EntryEffects'))
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/** The 3D opening needs WebGL and nothing else: the Watchdog below only lowers its quality when frames are slow. */
function capable() {
  try {
    const cv = document.createElement('canvas')
    const gl = (cv.getContext('webgl2') || cv.getContext('webgl')) as WebGLRenderingContext | null
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch { return false }
}

/** Only for visitors who have not just come back from a project, who have not asked for less motion, and whose device can draw it. */
function wanted() {
  if (typeof window === 'undefined' || prefersReduced() || !capable()) return false
  try { return !sessionStorage.getItem('o87:return') } catch { return true }
}

type Ui = { hint: HTMLElement | null; nav: HTMLElement | null }

/** Walk mode: how far from the middle of the desert you may roam, and how tall the eyes are. */
const ROAM = { cx: 0, cz: -60, r: 430, eye: 9, speed: 38 }

/**
 * The camera. Scrolling is the throttle: the camera flies from a low shot of the brick o87 logo, under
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
    const cx = (m.minX + m.maxX) / 2                        // the logo's own centre
    const legs = rampY(PILOT.z) + 9 * PILOT.s                // between the pilot's legs, under the hips
    const y0 = THREE.MathUtils.lerp(16, 30, tall)            // low, so the floating logo stands against the sky
    const up = (t: number) => THREE.MathUtils.lerp(y0, legs - 1, t)   // one steady climb from the opening shot to the ramp, under the logo
    const key: { p: number; v: THREE.Vector3 }[] = [
      { p: 0.0, v: new THREE.Vector3(cx, y0, d0 + LOGO_Z) },
      { p: 0.27, v: new THREE.Vector3(cx * 0.35, up(0.35), Math.min(d0 * 0.3, 70) + LOGO_Z) },
      { p: 0.4, v: new THREE.Vector3(0, up(0.65), 12 + LOGO_Z) },
      { p: 0.47, v: new THREE.Vector3(0, up(0.8), -1.5 + LOGO_Z) },
      { p: 0.55, v: new THREE.Vector3(0, legs - 1, -12) },
      { p: 0.62, v: new THREE.Vector3(0, legs, PILOT.z) },
      { p: 0.68, v: new THREE.Vector3(0, FLOOR_Y + 2, -34) },
      { p: 0.75, v: new THREE.Vector3(0, FLOOR_Y + 3.4, -44) },
      { p: 0.85, v: new THREE.Vector3(0, FLOOR_Y + 5, -90) },
      { p: 1.0, v: hallPose(aspect).pos },                                 // straight through the power rod (it dissolves on the way) and out the far side, facing the front viewport
    ]
    gate.copy(key[1].v)                                     // the tagline hangs here, so the camera flies through it
    const curve = new THREE.CatmullRomCurve3(key.map((k) => k.v), false, 'centripetal')
    const cum = [0]; for (let i = 1; i < key.length; i++) cum.push(cum[i - 1] + key[i].v.distanceTo(key[i - 1].v))
    const us = cum.map((c) => c / cum[cum.length - 1])
    const mapP = (p: number) => {
      for (let i = 1; i < key.length; i++) if (p <= key[i].p) return THREE.MathUtils.lerp(us[i - 1], us[i], (p - key[i - 1].p) / (key[i].p - key[i - 1].p))
      return 1
    }
    return { curve, mapP, fov0, tall, hallLook: hallPose(aspect).look, logoC: new THREE.Vector3(cx, (BASE + m.maxY) / 2 - 0.45 * BASE + 4 * tall, LOGO_Z), pilotC: new THREE.Vector3(0, legs + 4, PILOT.z - 10), doorC: new THREE.Vector3(0, FLOOR_Y + 9, -75) }
  }, [m, aspect])

  // walk mode: WASD / arrows + mouse (or the touch sticks), kept inside the roam circle and out of the saucer and the logo
  const fly = useRef({ on: false, in: false, x: 0, y: 0, z: 0, vy: 0, air: true, ramp: false, bob: 0, mv: 0, kick: 0, yaw: 0, pitch: 0, keys: new Set<string>(), lock: null as null | { t: number; p0: THREE.Vector3; p1: THREE.Vector3; q0: THREE.Quaternion; q1: THREE.Quaternion; sent: boolean } }).current
  useEffect(() => {
    const key = (e: KeyboardEvent, down: boolean) => {
      if (!entry.nav || entry.paused) return                                      // paused: the arrows belong to the slider
      const k = e.key.toLowerCase()
      if (down) fly.keys.add(k); else fly.keys.delete(k)
      if (k.startsWith('arrow') || k === ' ') e.preventDefault()
    }
    const kd = (e: KeyboardEvent) => key(e, true), ku = (e: KeyboardEvent) => key(e, false)
    const mm = (e: MouseEvent) => {
      if (!entry.nav || entry.paused) return                                      // captured or not: moving the mouse looks, no drag
      const s = 0.0022 * entry.sens
      fly.yaw -= e.movementX * s; fly.pitch = clamp(fly.pitch - e.movementY * s, -1.2, 1.2)
    }
    const blur = () => fly.keys.clear()
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('mousemove', mm); window.addEventListener('blur', blur); window.addEventListener('o87:pause', blur)
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('mousemove', mm); window.removeEventListener('blur', blur); window.removeEventListener('o87:pause', blur) }
  }, [fly])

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

    if (entry.nav) {
      if (entry.game) {                                                            // straight into the game: beside the pulled lever, facing the first wave
        entry.game = false
        Object.assign(fly, { on: true, in: true, air: false, x: LEVER.x, y: FLOOR_Y + ROAM.eye, z: LEVER.z + 12, vy: 0, kick: 0, yaw: Math.PI, pitch: 0 })
        cam.fov = 62; cam.updateProjectionMatrix()
      }
      if (!fly.on) {                                                               // start from wherever the fly-in camera stands, looking where it looks
        cam.getWorldDirection(ahead)
        fly.yaw = Math.atan2(-ahead.x, -ahead.z); fly.pitch = Math.asin(clamp(ahead.y, -1, 1))
        fly.x = cam.position.x; fly.z = cam.position.z; fly.on = true
        fly.y = cam.position.y; fly.vy = 70; fly.air = true; fly.kick = 0; fly.in = false        // pushes off from exactly where the viewer is looking, then falls to the ground
        if (import.meta.env.DEV) (window as unknown as { __fly: unknown }).__fly = fly
      }
      if (entry.paused) return
      if (entry.locking >= 0) {                                                    // a card was touched: glide up to it and look straight into it, then the page takes over with the warp
        if (!fly.lock) {
          const c = bayPoint(entry.locking), d = new THREE.Vector3(-c.x, 0, SAUCER.cz - c.z).normalize()   // from the bay in towards the middle of the hall
          const p1 = c.clone().addScaledVector(d, 34), t = new THREE.PerspectiveCamera()
          t.position.copy(p1); t.lookAt(c)
          fly.lock = { t: 0, p0: cam.position.clone(), p1, q0: cam.quaternion.clone(), q1: t.quaternion.clone(), sent: false }
        }
        const lk = fly.lock, e0 = clamp((lk.t += Math.min(dt, 0.05)) / 1.7), e = e0 * e0 * (3 - 2 * e0)
        cam.position.lerpVectors(lk.p0, lk.p1, e); cam.quaternion.copy(lk.q0).slerp(lk.q1, e)
        const fv = 62 - 26 * e; if (Math.abs(cam.fov - fv) > 0.02) { cam.fov = fv; cam.updateProjectionMatrix() }
        if (e0 >= 1 && !lk.sent) { lk.sent = true; entry.jump?.(entry.locking) }
        return
      }
      const K = (k: string) => (fly.keys.has(k) ? 1 : 0)
      let f = K('w') + K('arrowup') - K('s') - K('arrowdown') + navIn.mz, s = K('d') - K('a') + navIn.mx
      const mag = Math.hypot(f, s); if (mag > 1) { f /= mag; s /= mag }
      fly.yaw += (K('q') + K('arrowleft') - K('e') - K('arrowright')) * 1.7 * dt - navIn.lx * 2 * entry.sens * dt
      fly.pitch = clamp(fly.pitch + navIn.ly * 1.4 * entry.sens * dt, -1.2, 1.2)
      const v = ROAM.speed * (fly.keys.has('shift') ? 2.2 : 1) * Math.min(dt, 0.1)
      fly.x += (-Math.sin(fly.yaw) * f + Math.cos(fly.yaw) * s) * v
      fly.z += (-Math.cos(fly.yaw) * f - Math.sin(fly.yaw) * s) * v
      // the edge of the world, and the saucer's hull are solid
      const push = (cx: number, cz: number, r: number, inside: boolean) => {
        const dx = fly.x - cx, dz = fly.z - cz, d = Math.hypot(dx, dz) || 1
        if (inside ? d > r : d < r) { fly.x = cx + (dx / d) * r; fly.z = cz + (dz / d) * r }
      }
      push(ROAM.cx, ROAM.cz, ROAM.r, true)
      // the saucer stands high on its gear: on the ground you run under it; aboard (up the ramp), the hall's ring wall and the power rod are solid
      const cz = SAUCER.cz, R = SAUCER.R, dd = Math.hypot(fly.x, fly.z - cz), gap = Math.abs(fly.x) < 11 && fly.z > cz
      const open = getState().phase === 'invasion'
      if (dd >= R + 3) fly.in = false
      else if (fly.y > FLOOR_Y) fly.in = true                                       // eyes above the deck: up the ramp, not underneath
      if (fly.in) {
        if (!open) { if (!gap || dd < 98) push(0, cz, 97, true); else fly.x = clamp(fly.x, -11, 11) }
        push(0, cz, 8, false)
      }
      // you get on the ramp where it is near your feet (its foot), and stay on it however steeply it climbs
      const onRamp = fly.ramp = Math.abs(fly.x) < 13 && fly.z < RAMP.footZ && fly.z > RAMP.sillZ && !fly.in && (fly.ramp || fly.y - ROAM.eye > rampY(fly.z) - 5)
      const floor = fly.in ? FLOOR_Y : onRamp ? rampY(fly.z) : terrain(fly.x, fly.z)
      const gy = floor + ROAM.eye, d = Math.min(dt, 0.05)
      if (fly.y - gy > 6) fly.air = true                                           // stepped off the deck or the ramp
      if (fly.air) {                                                               // falling: gravity, then a heavy landing
        fly.vy -= 140 * d; fly.y += fly.vy * d
        if (fly.y <= gy) { fly.kick = Math.min(5, -fly.vy * 0.04); fly.y = gy; fly.vy = 0; fly.air = false }
      } else fly.y += (gy - fly.y) * (1 - Math.exp(-d * 14))
      // the step: a bob and a little sway while moving, easing out when you stop; the landing dip springs back
      fly.mv += ((fly.air ? 0 : Math.min(1, mag)) - fly.mv) * (1 - Math.exp(-d * 8))
      fly.bob += v * Math.min(1, mag) * 0.12 * (fly.air ? 0 : 1)
      fly.kick *= Math.exp(-d * 5)
      const bobY = Math.sin(fly.bob * 2) * 0.55 * fly.mv, sway = Math.cos(fly.bob) * 0.0055 * fly.mv
      cam.position.set(fly.x, fly.y + bobY - fly.kick, fly.z); cam.rotation.set(fly.pitch, fly.yaw, sway, 'YXZ')
      if (Math.abs(cam.fov - 62) > 0.02) { cam.fov += (62 - cam.fov) * (1 - Math.exp(-Math.min(dt, 0.1) * 6)); cam.updateProjectionMatrix() }
      return
    } else { fly.on = false; fly.lock = null }

    const uu = path.mapP(p)
    path.curve.getPointAt(uu, pos)
    path.curve.getTangentAt(Math.min(uu, 0.999), ahead).multiplyScalar(40).add(pos)
    tgt.copy(path.logoC).lerp(path.pilotC, smoothstep(0.08, 0.44, p)).lerp(path.doorC, smoothstep(0.63, 0.7, p)).lerp(ahead, smoothstep(0.72, 0.83, p)).lerp(path.hallLook, smoothstep(0.9, 1, p))
    const free = 1 - 0.85 * smoothstep(0.3, 0.4, p) * (1 - smoothstep(0.66, 0.72, p))     // keep steady under the logo and between the pilot's legs
    const amp = THREE.MathUtils.lerp(5, 2.2, smoothstep(0, 0.3, p)) * free
    pos.x += look.x * amp; pos.y -= look.y * amp * 0.5
    pos.y = Math.max(pos.y, terrain(pos.x, pos.z) + 2.5)
    cam.position.copy(pos); cam.lookAt(tgt)
    cam.rotateY(-look.x * 0.5); cam.rotateX(-look.y * 0.3)
    const t = state.clock.elapsedTime
    cam.rotateZ(Math.sin(t * 0.4) * 0.004); cam.rotateY(Math.sin(t * 0.27) * 0.004)
    const fov = THREE.MathUtils.lerp(path.fov0, 64, smoothstep(0.1, 0.5, p)) - 4 * smoothstep(0.6, 0.9, p) + 14 * path.tall * smoothstep(0.42, 0.52, p) * (1 - smoothstep(0.64, 0.72, p)) + 14 * path.tall * smoothstep(0.75, 0.95, p)
    if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix() }

    const h = ui.hint; if (h) { h.style.opacity = String(1 - smoothstep(0, 0.04, p)); h.style.visibility = p > 0.04 ? 'hidden' : '' }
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
      <Radiation />
      <Ground low={low} />
      <Blob x={0} z={SAUCER.cz} w={SAUCER.R * 2.5} d={SAUCER.R * 2.5} amt={0.6} />
      <Blob x={9} z={LOGO_Z - 14} w={120} d={40} amt={0.4} />
      <Logo m={m} />
      <Tagline gate={gate} />
      <HallTouch />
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
  const [nav, setNav] = useState(false)
  const [paused, setPaused] = useState(false)
  const sec = useRef<HTMLElement>(null), hint = useRef<HTMLDivElement>(null), navBtn = useRef<HTMLButtonElement>(null)
  const u = useMemo(() => ({ uTime: { value: 0 } }), [])
  const mob = isMobile(), modest = isModest()

  useEffect(() => {
    if (!on) return
    entry.present = true
    let dead = false
    buildMosaic().then((r) => { if (!dead) setM(r) }).catch(() => { if (!dead) { setOk(false); entry.present = false } })
    return () => { dead = true; entry.present = false }
  }, [on])
  // the corner Tour button stays away while the opening scene is on screen
  useEffect(() => {
    document.documentElement.classList.toggle('on-entry', on && ok && live)
    return () => document.documentElement.classList.remove('on-entry')
  }, [on, ok, live])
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
  // the pause freezes the walker and the game; nothing to pause once you are defeated or flying into a card
  const pause = () => {
    if (entry.locking >= 0 || getInvasion().gameOver) return
    setPaused(true)
    if (document.pointerLockElement) document.exitPointerLock()
  }
  useEffect(() => {
    if (!paused) return
    const at = performance.now()
    entry.paused = true; navIn.mx = navIn.mz = navIn.lx = navIn.ly = 0
    window.dispatchEvent(new Event('o87:pause'))                                  // drops held keys and the trigger
    return () => { entry.paused = false; shiftTimers(performance.now() - at) }
  }, [paused])
  const capture = () => {
    if (!isCoarse()) { try { void Promise.resolve((sec.current?.querySelector('canvas') as HTMLCanvasElement | null)?.requestPointerLock?.()).catch(() => {}) } catch { /* drag to look instead */ } }
  }
  const resume = () => { setPaused(false); capture() }
  const leave = () => {
    const playing = getState().phase === 'invasion'
    setNav(false)
    if (playing) jumpToY(0)
  }
  // walk mode: the page stops scrolling, the mouse is captured (Esc gives it back and pauses), and the scene is always drawn at full rate
  useEffect(() => {
    entry.nav = nav
    if (!nav) { navIn.mx = navIn.mz = navIn.lx = navIn.ly = 0; return }
    const root = document.documentElement, was = root.style.overflow
    root.style.overflow = 'hidden'
    // Esc (which also gives the mouse back, sending no keydown) or P pauses; pressed again, it resumes
    const lock = () => { if (!document.pointerLockElement) pause() }
    const esc = (e: KeyboardEvent) => { if (e.repeat || (e.key !== 'Escape' && e.key.toLowerCase() !== 'p') || e.target instanceof HTMLInputElement && e.target.type !== 'range') return; if (entry.paused) resume(); else pause() }
    const out = () => setNav(false)
    window.addEventListener('o87:exitwalk', out)
    // a touched project card: once the camera is up against it, the page flashes out and runs the warp
    entry.locking = -1
    entry.jump = (i) => { void jumpFromWalk(i, () => setNav(false)) }   // walk mode ends only once the flash has covered the screen
    document.addEventListener('pointerlockchange', lock); window.addEventListener('keydown', esc)
    // the browser can refuse the capture (e.g. right after an Esc): a click on the scene asks again
    const relock = (e: PointerEvent) => {
      if (entry.paused || e.pointerType !== 'mouse' || document.pointerLockElement || !(e.target instanceof HTMLCanvasElement)) return
      try { void Promise.resolve(e.target.requestPointerLock()).catch(() => {}) } catch { /* drag to look instead */ }
    }
    window.addEventListener('pointerdown', relock)
    return () => {
      window.removeEventListener('pointerdown', relock)
      window.removeEventListener('o87:exitwalk', out); setPaused(false)
      root.style.overflow = was; entry.nav = false; entry.near = -1; entry.locking = -1
      document.removeEventListener('pointerlockchange', lock); window.removeEventListener('keydown', esc)
      if (document.pointerLockElement) document.exitPointerLock()
      // any way out of walk mode ends the game
      resetInvasion()
      if (getState().phase === 'invasion') setState({ phase: 'idle' })
    }
  }, [nav])
  const enterNav = () => { capture(); setNav(true) }
  // the business card's Free offer button: asked until the scene is ready
  useEffect(() => {
    const offer = () => {
      if (!shown || getState().phase !== 'idle' || document.documentElement.classList.contains('touring')) return
      document.documentElement.classList.add('card-free')                          // the card hid the site's buttons; the sign-up needs them
      window.parent.postMessage({ source: 'o87-portfolio', type: 'offer-start' }, location.origin)
      void teleportToOffer()
    }
    window.addEventListener('o87:offer', offer)
    return () => window.removeEventListener('o87:offer', offer)
  }, [shown])
  // the business card's Game button: skip the walk and the lever. The card asks again until the scene is ready.
  const fromCard = useRef(false)
  useEffect(() => {
    const play = () => {
      if (!shown || getState().phase !== 'idle' || document.documentElement.classList.contains('touring')) return
      jumpToY(0)
      fromCard.current = entry.game = true
      document.documentElement.classList.add('card-free')                          // the card hid the site's buttons; the game needs its own
      if (nav) setState({ phase: 'invasion' }); else setNav(true)
      window.parent.postMessage({ source: 'o87-portfolio', type: 'game-start' }, location.origin)
    }
    window.addEventListener('o87:game', play)
    return () => window.removeEventListener('o87:game', play)
  }, [shown, nav])
  useEffect(() => {
    if (!nav) return
    if (entry.game) setState({ phase: 'invasion' })
    return () => {
      entry.game = false
      if (fromCard.current) { fromCard.current = false; window.parent.postMessage({ source: 'o87-portfolio', type: 'game-end' }, location.origin) }
    }
  }, [nav])
  const ui = useMemo<Ui>(() => ({ get hint() { return hint.current }, get nav() { return navBtn.current } }), [])
  if (!on || !ok) return null
  const fx = !mob && !modest && !low
  return (
    <section className={'entry' + (nav ? ' entry--nav' : '')} id="entry" ref={sec} aria-label="Opening scene: scroll to fly under the o87 logo into the ship">
      <div className="entry__pin">
        {m ? (
          <Canvas
            flat
            frameloop="never"
            dpr={low ? 1 : mob ? [1, 1.5] : [1, Math.min(window.devicePixelRatio || 1, 2)]}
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
        <TourGate ref={hint} ready={shown} onGame={() => { capture(); window.dispatchEvent(new Event('o87:game')) }} />
        <button type="button" className="entry__nav" ref={navBtn} onClick={() => (nav ? pause() : enterNav())}>{nav ? '❚❚ Pause' : '🕹 Play'}</button>
        {nav ? null : <FullScreenButton className="entry__fs" />}
        {paused ? <PauseMenu resume={resume} exit={leave} /> : null}
        {nav ? <div className="entry__navhelp" aria-hidden="true">{isCoarse() ? 'left stick walk · right stick look · inside the ship, tap a project on the wall' : 'WASD walk · mouse look · shift run · inside the ship: red lever (L) starts the invasion, Space shoots, F melee, G grenade, click a project on the wall · Esc pause'}</div> : null}
        {nav && !paused && isCoarse() ? <NavPad /> : null}
        {nav ? <LeverButton /> : null}
      </div>
    </section>
  )
}

/** Shown while you stand by the invasion lever: the touch way to pull it. */
function LeverButton() {
  const [near, setNear] = useState(false)
  useEffect(() => { const id = window.setInterval(() => setNear(entry.nearLever), 150); return () => clearInterval(id) }, [])
  return near ? <button type="button" className="entry__lever" onClick={() => window.dispatchEvent(new Event('o87:lever'))}>Pull lever</button> : null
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
      if (entry.nav || now < busy || now - last >= 1000 / 30 - 2) { last = now; advance(now / 1000) }
    }
    id = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(id); events.forEach((e) => window.removeEventListener(e, poke)) }
  }, [advance])
  return null
}

/** Lowers the quality when frames stay slower than about 24fps. It never takes the scene away: the site always opens outside. */
function Watchdog({ onSlow }: { onSlow: () => void }) {
  const acc = useRef({ n: 0, t: 0 })
  useFrame((_, dt) => {
    if (dt > 0.25) return
    const a = acc.current; a.n++; a.t += dt
    if (a.n >= 90) { if (a.t / a.n > 1 / 24) onSlow(); a.n = 0; a.t = 0 }
  })
  return null
}
