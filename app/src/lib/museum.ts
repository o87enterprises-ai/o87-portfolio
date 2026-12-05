/* The gallery engine: camera states, painting holes + CSS3D iframes, lazy live-site manager, input.
   Technique (unchanged from the vanilla build): CSS3DRenderer (iframes) sits UNDER a transparent WebGL canvas;
   every painting has a "hole" plane (NoBlending, alpha 0) so the room occludes the iframes correctly.
   1 world unit = 1 CSS px. React only draws chrome around this; the loop below never re-renders React. */
import * as THREE from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import { EYE, FOV, IH, IW, LOAD_N, MAX_LIVE, PH, PW, PY, R, START_Z, isCoarse, prefersReduced } from '../config'
import { N, SECTIONS, STEP, WORKS } from '../data/works'
import { scrollToId } from './scroll'
import { getState, setState } from './store'

export type Art = {
  i: number; el: HTMLDivElement; obj: CSS3DObject; hole: THREE.Mesh; frame: THREE.Group
  iframe: HTMLIFrameElement | null; fill: number; fillT: number; sx: number; sy: number; dist: number
}
const mod = (a: number, n: number) => ((a % n) + n) % n
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const quatY = (a: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0, 'YXZ'))
export const phi = (i: number) => i * STEP

/* ---- shared scene handles (filled in by the R3F components) ---- */
export const cssScene = new THREE.Scene()
export const arts: Art[] = []
export const holes: THREE.Mesh[] = []
export const rig = { logo: null as THREE.Object3D | null, camera: null as THREE.PerspectiveCamera | null, stage: null as HTMLElement | null, canvas: null as HTMLCanvasElement | null, css: null as CSS3DRenderer | null }

/* ---- motion state read by the frame loop and by the orbit ring ---- */
export const nav = { yaw: 0, yawT: 0, pitch: 0, pitchT: 0, hover: -1, dragging: false, mouse: { x: 0, y: 0, px: 0, py: 0, in: false } }
let cur: Art | null = null
let saved = { yaw: 0 }
let tw: null | { p0: THREE.Vector3; q0: THREE.Quaternion; p1: THREE.Vector3; q1: THREE.Quaternion; t0: number; ms: number; done?: () => void } = null
let reduced = false

export const curIdx = () => mod(Math.round(-nav.yaw / STEP), N)
/** Continuous painting index (for the orbit ring). */
export const floatIdx = () => -nav.yaw / STEP

function tweenTo(pos: THREE.Vector3, quat: THREE.Quaternion, ms: number, done?: () => void) {
  const c = rig.camera!
  tw = { p0: c.position.clone(), q0: c.quaternion.clone(), p1: pos, q1: quat, t0: performance.now(), ms: reduced ? Math.min(ms, 500) : ms, done }
}
function stepTween(now: number) {
  if (!tw || !rig.camera) return
  const c = rig.camera, t = Math.min(1, (now - tw.t0) / tw.ms), e = ease(t)
  c.position.lerpVectors(tw.p0, tw.p1, e)
  c.quaternion.copy(tw.q0).slerp(tw.q1, e)
  if (t >= 1) { const f = tw.done; tw = null; f?.() }
}

function showUI(v: boolean) {
  setState({ ui: v })
  document.body.classList.toggle('ui-off', !v)
}

/* ---------------- live iframe manager ---------------- */
function mountIframe(a: Art) {
  const w = WORKS[a.i]
  if (a.iframe || w.off || w.embed === false) return
  const f = document.createElement('iframe')
  f.title = w.title + ' (live)'
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock')
  f.setAttribute('allow', 'fullscreen; autoplay; xr-spatial-tracking')
  f.referrerPolicy = 'no-referrer'
  f.setAttribute('scrolling', 'yes')
  f.addEventListener('load', () => f.classList.add('on'))
  f.src = w.url
  a.el.appendChild(f); a.iframe = f
}
function unmountIframe(a: Art) { if (a.iframe) { a.iframe.remove(); a.iframe = null } }
let lastMgr = 0, lastMount = 0
function manage(now: number) {
  if (now - lastMgr < 250) return
  lastMgr = now
  const c = curIdx(), open = cur
  arts.forEach((a, i) => { let d = Math.abs(i - c); d = Math.min(d, N - d); a.dist = d; a.obj.visible = d <= 4 || a === open })
  const near = arts.filter((a) => a.dist <= LOAD_N || a === open)
    .sort((p, q) => (p === open ? -1 : p.dist) - (q === open ? -1 : q.dist)).slice(0, MAX_LIVE)
  arts.forEach((a) => { if (!near.includes(a)) unmountIframe(a) })
  const fresh = near.filter((a) => !a.iframe && !WORKS[a.i].off && WORKS[a.i].embed !== false)
  const still = open || (!nav.dragging && Math.abs(nav.yawT - nav.yaw) < 0.02)   // do not load sites you are only turning past
  if (still && fresh.length && now - lastMount > 900) { lastMount = now; mountIframe(fresh[0]) }   // one at a time, nearest first
}

/* ---------------- fit the painting to the viewport (leave room for the top bar) ---------------- */
function fitFor() {
  const stage = rig.stage!, W = stage.clientWidth, H = stage.clientHeight, barPx = W < 700 ? 92 : 74
  let p = Math.min(W / PW, (H - barPx) / PH)
  const d = Math.min(1000, H / 2 / (p * Math.tan((FOV * Math.PI) / 360)))
  p = H / 2 / (d * Math.tan((FOV * Math.PI) / 360))
  return { d, p, shift: barPx / 2 / p, bar: barPx, W, H }
}
function poseFor(a: Art) {
  const f = fitFor(), ph = phi(a.i), rad = R - 36 - f.d
  return { pos: new THREE.Vector3(Math.sin(ph) * rad, PY + f.shift, -Math.cos(ph) * rad), quat: quatY(-ph), fit: f }
}
// Settle: the iframe's CSS size becomes the real on-screen viewport area (below the top bar) so the site gets a true
// responsive layout; the wall "hole" then grows from painting to full screen.
function settle(a: Art) {
  const f = fitFor(), h = f.H - f.bar
  a.el.style.width = f.W + 'px'; a.el.style.height = h + 'px'
  a.obj.scale.setScalar(1 / f.p)
  a.sx = f.W / (f.p * PW); a.sy = h / (f.p * PH); a.fillT = 1
  a.frame.visible = false
  // the window can be taller than the room on tall screens: let it cut through floor and ceiling too
  ;(a.hole.material as THREE.Material).depthTest = false; a.hole.renderOrder = 1000
}
function unsettle(a: Art) {
  a.el.style.width = IW + 'px'; a.el.style.height = IH + 'px'; a.obj.scale.setScalar(PW / IW)
  a.hole.scale.set(1, 1, 1); a.fill = 0; a.fillT = 0; a.frame.visible = true
  ;(a.hole.material as THREE.Material).depthTest = true; a.hole.renderOrder = 0
}

export function openWork(i: number) {
  if (getState().phase !== 'walk') return
  const w = WORKS[i]
  if (w.embed === false && !w.off) {                 // can't be framed (e.g. Truegle): launch it straight away on the first click
    const win = window.open(w.url, '_blank')
    if (win) { try { win.opener = null } catch { /* noop */ } return }
  }
  const a = arts[i]
  cur = a; saved = { yaw: nav.yaw }
  setState({ phase: 'zoom', cur: i })
  setHover(-1); showUI(false)
  manage(0); mountIframe(a)
  const pose = poseFor(a)
  tweenTo(pose.pos, pose.quat, 2800, () => {
    setState({ phase: 'inside' }); settle(a)
    a.el.classList.add('active'); rig.stage!.classList.add('inside'); document.body.classList.add('inside-mode'); document.documentElement.classList.add('lock')
    ;(document.getElementById('bar-leave') as HTMLElement | null)?.focus({ preventScroll: true })
  })
}
function backToHall(ms: number) {
  tweenTo(new THREE.Vector3(0, EYE, 0), quatY(saved.yaw), ms, () => {
    nav.yaw = nav.yawT = saved.yaw; nav.pitch = nav.pitchT = 0; cur = null
    setState({ phase: 'walk', cur: -1 }); showUI(true); updateIdx(true)
  })
}
export function leave() {
  if (!cur) return
  const a = cur, ph = getState().phase
  if (ph === 'zoom') { setState({ phase: 'leave' }); backToHall(1500); return }   // changed your mind mid-zoom
  if (ph !== 'inside') return
  setState({ phase: 'leave' })
  a.el.classList.remove('active'); rig.stage!.classList.remove('inside'); document.body.classList.remove('inside-mode'); document.documentElement.classList.remove('lock')
  a.fillT = 0                                        // shrink the window back to a painting, then walk away
  const touched = !!a.iframe && document.activeElement === a.iframe
  setTimeout(() => {
    if (touched && a.iframe) { a.iframe.classList.remove('on'); a.iframe.src = WORKS[a.i].url }   // back to its landing page
    unsettle(a); backToHall(2000)
  }, reduced ? 50 : 520)
}

/* ---------------- walking round ---------------- */
const snap = (a: number) => -Math.round(-a / STEP) * STEP
export function step(d: number) {
  if (getState().phase !== 'walk') return
  setState({ hint: false }); nav.yawT = snap(nav.yawT) - d * STEP
}
export function goto(i: number) {                    // turn the shortest way round to painting i
  if (getState().phase !== 'walk') return
  const d = mod(i - curIdx() + N / 2, N) - N / 2
  setState({ hint: false }); nav.yawT = snap(nav.yawT) - d * STEP
}
export const gotoSection = (sc: number) => goto(Math.max(0, WORKS.findIndex((w) => w.sec === sc)))
function updateIdx(force = false) {
  const i = curIdx()
  if (force || i !== getState().idx) setState({ idx: i })
}
export function engage() {
  const s = getState()
  if (s.started) return
  setState({ started: true })
  if (s.phase === 'intro') {                         // push straight through the logo to the middle of the rotunda
    setState({ phase: 'enter' })
    tweenTo(new THREE.Vector3(0, EYE, 0), quatY(0), 5000, () => {
      nav.yaw = nav.yawT = 0
      if (rig.logo) rig.logo.visible = false
      setState({ phase: 'walk', hint: true }); showUI(true); updateIdx(true)
    })
  }
}

let introAcc = 0                                    // wheel travel gathered on the intro screen
/** Back to the landing view: the logo in front of you, waiting for the swipe up. */
export function resetIntro() {
  if (cur) return                                   // inside a work the nav is hidden; the X is the way out
  tw = null; introAcc = 0; nav.yaw = nav.yawT = nav.pitch = nav.pitchT = 0; setHover(-1)
  if (rig.logo) rig.logo.visible = true
  document.body.classList.remove('ui-off')
  setState({ phase: 'intro', started: false, ui: false, hint: false, idx: 0 })
}

/* how far you can tilt: down to the floor, up to the sky */
const FLOOR = -0.45, SKY = 0.55
const clampPitch = (p: number) => Math.max(FLOOR, Math.min(SKY, p))

/* ---------------- picking + input ---------------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
export function pick(cx: number, cy: number) {
  if (!rig.canvas || !rig.camera) return -1
  const r = rig.canvas.getBoundingClientRect()
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1)
  ray.setFromCamera(ndc, rig.camera)
  const h = ray.intersectObjects(holes, false)
  return h.length ? (h[0].object.userData.i as number) : -1
}
function setHover(i: number) {
  if (i !== nav.hover) { nav.hover = i; document.body.classList.toggle('cur-hover', i >= 0) }
}
const radPerPx = () => (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) * rig.camera!.aspect)) / Math.max(1, rig.stage!.clientWidth)

/** Wire pointer / wheel / key input. Returns an unbind function. */
export function bindInput(stage: HTMLElement, canvas: HTMLCanvasElement) {
  const coarse = isCoarse()
  let drag: null | { x: number; y: number; p0: number; lx: number; lt: number; y0: number; moved: boolean; vx: number; id: number; hit: number } = null
  let intro: null | { y: number; id: number } = null
  let lastWheel = 0, past = 0, pastAt = 0, leaving = 0   // past: downward scroll beyond the floor view
  const ph = () => getState().phase

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    const r = stage.getBoundingClientRect(), m = nav.mouse
    m.x = ((e.clientX - r.left) / r.width) * 2 - 1; m.y = ((e.clientY - r.top) / r.height) * 2 - 1
    m.px = e.clientX; m.py = e.clientY; m.in = true
    document.body.classList.add('cur-on')
    if (ph() === 'walk' && !nav.dragging) setHover(pick(e.clientX, e.clientY))
  }
  const onLeave = () => { nav.mouse.in = false; document.body.classList.remove('cur-on'); setHover(-1) }
  const down = (e: PointerEvent) => {
    if (ph() === 'intro') { intro = { y: e.clientY, id: e.pointerId }; return }   // a plain tap does nothing: it takes a swipe up
    if (ph() !== 'walk') return
    nav.yawT = nav.yaw; nav.pitchT = nav.pitch
    drag = { x: e.clientX, y: e.clientY, p0: nav.pitch, lx: e.clientX, lt: performance.now(), y0: nav.yaw, moved: false, vx: 0, id: e.pointerId, hit: pick(e.clientX, e.clientY) }
    try { canvas.setPointerCapture(e.pointerId) } catch { /* noop */ }
  }
  const move = (e: PointerEvent) => {
    if (intro && e.pointerId === intro.id) { if (intro.y - e.clientY > 50) { intro = null; engage() } return }
    if (!drag || e.pointerId !== drag.id) return
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { drag.moved = true; nav.dragging = true }
    if (drag.moved && Math.abs(e.clientX - drag.x) > 24) setState({ hint: false })   // the swipe hint stays until you go sideways
    if (drag.moved) {
      const now = performance.now(), dt = Math.max(1, now - drag.lt)
      drag.vx = drag.vx * 0.7 + ((e.clientX - drag.lx) / dt) * 0.3; drag.lx = e.clientX; drag.lt = now
      nav.yawT = drag.y0 + (e.clientX - drag.x) * radPerPx()      // finger right = look left, like pulling the wall along
      const tilt = drag.p0 + (e.clientY - drag.y) * (((FOV * Math.PI) / 180) / Math.max(1, rig.stage!.clientHeight))
      nav.pitchT = clampPitch(tilt)                                  // finger down = look up
      if (e.pointerType === 'touch' && window.scrollY <= 4 && tilt < FLOOR - 0.12 && Math.abs(e.clientY - drag.y) > Math.abs(e.clientX - drag.x)) {
        nav.yawT = snap(nav.yawT); drag = null; nav.dragging = false; scrollToId('projects')   // swiped on past the floor: down to the list
      }
    }
  }
  const endDrag = (e: PointerEvent | null, cancelled: boolean) => {
    if (!drag || (e && e.pointerId !== drag.id)) return
    const d = drag; drag = null; nav.dragging = false
    if (!d.moved) {
      if (!cancelled && e && ph() === 'walk') { const i = d.hit >= 0 ? d.hit : pick(e.clientX, e.clientY); if (i >= 0) openWork(i) }
      return
    }
    nav.yawT = snap(nav.yawT + d.vx * radPerPx() * 220)            // a flick carries on, then settles on a painting
  }
  const up = (e: PointerEvent) => { intro = null; endDrag(e, false) }
  const cancel = () => { intro = null; endDrag(null, true) }
  const wheel = (e: WheelEvent) => {
    if (performance.now() < leaving) { e.preventDefault(); e.stopPropagation(); return }   // leftover momentum must not cancel the glide to the list
    const p = ph()
    if (p === 'intro') { e.preventDefault(); introAcc += e.deltaY; if (introAcc > 40) engage(); return }   // scroll down = walk forward
    if (p !== 'walk') { if (p !== 'inside') e.preventDefault(); return }
    if (window.scrollY > 4) return                                  // page is scrolled: let it scroll
    e.preventDefault(); e.stopPropagation()
    const now = performance.now(), unit = e.deltaMode === 1 ? 33 : 1
    const side = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)
    if (side) {                                                      // sideways: next / previous project
      const d = e.deltaX || e.deltaY
      if (now - lastWheel < 380 || Math.abs(d) < 4) return
      lastWheel = now; step(d > 0 ? 1 : -1)
      return
    }
    const dy = e.deltaY * unit                                       // up: toward the sky; down: toward the floor
    if (dy > 0 && nav.pitchT <= FLOOR + 0.001) {                     // keep scrolling down: on to the project list
      if (now - pastAt > 600) past = 0
      past += dy; pastAt = now
      if (past > 140) { past = 0; leaving = now + 1200; scrollToId('projects') }
      return
    }
    past = 0; nav.pitchT = clampPitch(nav.pitchT - dy * 0.0016)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { if (ph() === 'inside' || ph() === 'zoom') leave(); return }
    if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName || '')) return
    if (window.scrollY > 4 && ph() !== 'inside') return           // reading the page below: keys belong to the page
    const k = e.key
    if (['ArrowRight', 'd', 'D'].includes(k)) { engage(); step(1); e.preventDefault() }
    else if (['ArrowLeft', 'a', 'A'].includes(k)) { engage(); step(-1); e.preventDefault() }
    else if (['ArrowUp', 'w', 'W'].includes(k)) { engage(); if (ph() === 'walk') nav.pitchT = clampPitch(nav.pitchT + 0.16); e.preventDefault() }
    else if (['ArrowDown', 's', 'S'].includes(k)) {
      engage(); e.preventDefault()
      if (ph() !== 'walk') return
      if (nav.pitchT <= FLOOR + 0.001) scrollToId('projects'); else nav.pitchT = clampPitch(nav.pitchT - 0.16)
    }
    else if ((k === 'Enter' || k === ' ') && ph() === 'walk' && document.activeElement === document.body) { openWork(curIdx()); e.preventDefault() }
  }
  stage.addEventListener('pointermove', onMove); stage.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel)
  stage.addEventListener('wheel', wheel, { passive: false })
  document.addEventListener('keydown', key)
  const paged = () => document.body.classList.toggle('paged', window.scrollY > 4)   // below the top, touch scrolls the page again
  window.addEventListener('scroll', paged, { passive: true }); paged()
  void coarse
  return () => {
    stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerleave', onLeave)
    canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel)
    stage.removeEventListener('wheel', wheel); document.removeEventListener('keydown', key)
    window.removeEventListener('scroll', paged)
  }
}

/* ---------------- resize + per-frame ---------------- */
export function resize() {
  const { stage, css, camera } = rig
  if (!stage || !css || !camera) return
  const w = stage.clientWidth, h = stage.clientHeight
  css.setSize(w, h)
  if (getState().phase === 'inside' && cur) { settle(cur); cur.fill = 1; cur.hole.scale.set(cur.sx, cur.sy, 1); camera.position.copy(poseFor(cur).pos) }
}

let visible = true
export function setVisible(v: boolean) { visible = v }
let last = 0
/** Called every frame from the R3F rig, before the WebGL render. */
export function frame(now: number) {
  const camera = rig.camera
  if (!camera || !rig.css) return
  reduced = prefersReduced()
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now
  if (!visible || document.hidden) return
  const phase = getState().phase, coarse = isCoarse()

  if (phase === 'intro') {
    camera.position.set(0, EYE, START_Z); camera.rotation.set(0, Math.sin(now / 4000) * 0.03, 0)
  } else if (phase === 'walk') {
    nav.yaw += (nav.yawT - nav.yaw) * (1 - Math.exp(-dt * (nav.dragging ? 22 : 6)))
    nav.pitch += (nav.pitchT - nav.pitch) * (1 - Math.exp(-dt * (nav.dragging ? 22 : 6)))
    camera.position.set(0, EYE, 0); camera.rotation.set(nav.pitch + Math.sin(now / 5000) * 0.01, nav.yaw, 0)
    updateIdx()
  } else stepTween(now)

  if (cur && cur.fill !== cur.fillT) {
    cur.fill += (cur.fillT - cur.fill) * (1 - Math.exp(-dt * 7))
    if (Math.abs(cur.fillT - cur.fill) < 0.003) cur.fill = cur.fillT
    cur.hole.scale.set(1 + (cur.sx - 1) * cur.fill, 1 + (cur.sy - 1) * cur.fill, 1)
  }
  if (phase === 'walk' && nav.mouse.in && !coarse && !nav.dragging && now - lastHover > 90) { lastHover = now; setHover(pick(nav.mouse.px, nav.mouse.py)) }
  manage(now)
}
let lastHover = 0

export function hueFor(i: number) { return SECTIONS[WORKS[i].sec].hue }
/** Debug / test hook. */
export function debugApi() {
  return {
    screen: (i: number) => { const v = holes[i].position.clone().project(rig.camera!), r = rig.canvas!.getBoundingClientRect(); return [((v.x + 1) / 2) * r.width + r.left, ((1 - v.y) / 2) * r.height + r.top] },
    pick, cam: () => [rig.camera!.position.toArray(), rig.camera!.rotation.toArray()], WORKS, open: openWork, leave,
    state: () => getState().phase, step, goto, engage, idx: curIdx, setYaw: (a: number) => { nav.yaw = nav.yawT = a },
  }
}
