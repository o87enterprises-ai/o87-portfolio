import { useSyncExternalStore } from 'react'
import { WORKS } from '../data/works'
import { pace } from '../config'
import { engage, leaveSite, pick, returnToBridge } from './flight'

/** How much slower the tour's lock-on and jump run than normal. Just above 1 keeps the look-round during them (the scene checks pace > 1). */
const TOUR_PACE = 1.15
/** The longest one project stays on screen. */
const PREVIEW_MS = 10000
/** The opening camera push-in (logo, under the saucer, into the cockpit), on a smooth ramp. */
const PUSH_IN_S = 4
/** The visitor's « / » choices: how fast the tour plays (1 = the cinematic default). It scales the lock-on and jump, the pauses, and the project's own story. */
const SPEEDS = [0.5, 0.75, 1, 1.5, 2]
import { glideToId, jumpToY, landOn, restartScene } from './scroll'
import { entry } from './entry'
import { getState } from './store'

/** Auto tour: from the bridge, visit every project that can be framed, look round it briefly, come back, go to the next. */
let running = false, abort = false, leaving = false
/** Pending skips (+1 next, -1 previous). Every wait in the tour ends early while one is pending. */
let skipDir = 0
/** True once the first project is being visited: before that (the push-in) there is nothing to skip to. */
let ready = false
/** The visitor pressed Explore: the project's story is paused and the site is theirs until they press Back to tour. */
let exploring = false
let level = 2
let view = { ready, level, exploring }
const subs = new Set<() => void>()
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const emit = () => { view = { ready, level, exploring }; subs.forEach((f) => f()) }
export const touring = () => running
export const useTouring = () => useSyncExternalStore(subscribe, touring, touring)
export const useTourControls = () => useSyncExternalStore(subscribe, () => view, () => view)
export const SPEED_LEVELS = SPEEDS
const speed = () => SPEEDS[level]
const halted = () => abort || skipDir !== 0

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** Resolves true when `ok()` turns true, false if the tour is stopped or skipped, or it takes longer than `ms`. */
async function until(ok: () => boolean, ms = 12000) {
  for (let t = 0; t < ms && !halted(); t += 100) { if (ok()) return true; await wait(100) }
  return !halted() && ok()
}
/** A visitor who touches the open project has it to themselves until they leave it alone this long. */
const HOLD_MS = 5000
let holdUntil = 0
const held = () => Date.now() < holdUntil
const hold = () => { holdUntil = Date.now() + HOLD_MS }

/** Sleeps in short steps so Stop and Skip are felt at once. */
async function dwell(ms: number, every?: (t: number) => void) {
  for (let t = 0; t < ms && !halted(); ) {
    if (held()) { await wait(250); continue }
    every?.(t); await wait(250); t += 250
  }
}

/** The project in the frame (its helper script is what listens to us). */
const projectWindow = () => (document.querySelector('.viewer iframe') as HTMLIFrameElement | null)?.contentWindow ?? null

/** Scroll the open project down and back up. Only possible when the site is on our own origin: browsers do not let a page drive another site's frame. */
function makeBrowse() {
  const fired = new Set<number>()
  return (t: number) => {
    const f = document.querySelector('.viewer iframe') as HTMLIFrameElement | null
    try {
      const w = f?.contentWindow
      if (!w) return
      const u = t * speed()                                              // faster tour: the same look-round, sooner
      for (const mark of [1000, 2250, 3500, 4750]) {
        if (u < mark || fired.has(mark)) continue
        fired.add(mark)
        if (mark === 4750) w.scrollTo({ top: 0, behavior: 'smooth' })
        else w.scrollBy({ top: Math.round(w.innerHeight * 0.7), behavior: 'smooth' })
      }
    } catch { /* another origin: just look */ }
  }
}

/** The tour's order: Natural Beauty, Crowd Control, Truegle, the client projects (Bo Wimbley first), the subscription services, then everything else in the order of the target rail. */
const TOUR_FIRST = ['Natural Beauty', 'Crowd Control', 'Truegle', 'Bo Wimbley', 'AddieBear Realty', 'NW Siding', 'Willamette Valley Outfitters', 'Optimo Prim3', 'GenieList', "Clip'd", 'Aura']
const tourOrder = () => {
  const lead = TOUR_FIRST.map((t) => WORKS.findIndex((w) => w.title === t)).filter((i) => i >= 0)
  return [...lead, ...WORKS.map((_, i) => i).filter((i) => !lead.includes(i))]
}

/** Each project carries a small helper (o87-tour-agent.js). Browsers will not let this page scroll or click inside another
 *  site's frame, so the helper does it from within on our command: it scrolls the whole page, lets every animation play and
 *  presses the buttons that carry the story on. Resolves true when the helper took the project and finished, false when
 *  the project has no helper (the caller then falls back to a short look). */
const MSG = 'o87-tour'
async function drive(maxMs: number): Promise<boolean> {
  const win = projectWindow()
  if (!win) return false
  let answered = false, finished = false
  let end = Date.now() + maxMs
  const on = (e: MessageEvent) => {
    if (e.source !== win || e.data?.source !== MSG || e.data.type === 'hello') return   // hello only says it has loaded: it has not heard 'start' yet
    answered = true
    if (e.data.type === 'done') finished = true
    if (e.data.type === 'touch') hold()
  }
  window.addEventListener('message', on)
  try {
    // the project may still be loading: ask until its helper answers (up to 3.5 s, counted in the preview's time)
    for (let t = 0; t < 3500 && !answered && !halted() && !exploring; t += 400) { win.postMessage({ source: MSG, type: 'start', k: speed() }, '*'); await wait(400) }
    if (!answered) return false
    while (Date.now() < end && !finished && !halted() && !exploring) { await wait(200); if (held()) end += 200 }   // time spent in the visitor's hands is not the tour's
    if (!finished) win.postMessage({ source: MSG, type: 'stop' }, '*')
    return true
  } finally { window.removeEventListener('message', on) }
}

/** Starts the tour once the opening scene has drawn its first frame (or at once when there is no opening scene). */
export async function startTourWhenReady() {
  for (let t = 0; t < 20000; t += 200) {
    const boot = document.querySelector('.entry__boot'), entry = document.querySelector('.entry')
    if (!entry || boot?.classList.contains('off') || (t > 4000 && !boot)) break
    await wait(200)
  }
  void startTour()
}

/** Tells a page that framed the portfolio (the business card) that the tour has ended. */
const tellParent = (type: string, extra: object = {}) => { try { if (window.parent !== window) window.parent.postMessage({ source: 'o87-portfolio', type, ...extra }, location.origin) } catch { /* not ours */ } }

/** Phones sleep while a visitor just watches: hold the screen awake for the tour. The browser drops the hold when the page is hidden, so ask again on return. */
let awake: WakeLockSentinel | null = null
function stayAwake() {
  if (document.visibilityState !== 'visible') return
  navigator.wakeLock?.request('screen').then((l) => { if (running) awake = l; else void l.release() }).catch(() => { /* refused, e.g. battery saver */ })
}

export async function startTour() {
  if (running) return
  running = true; abort = false; leaving = false; skipDir = 0; ready = false; pace.k = TOUR_PACE / speed(); entry.tour = true; document.documentElement.classList.add('touring'); emit(); tellParent('tour-start')
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { if (exploring) resumeTour(); else exitTour() }
    else if (e.key === 'ArrowRight' && ready) { e.preventDefault(); skipTour(1) }
    else if (e.key === 'ArrowLeft' && ready) { e.preventDefault(); skipTour(-1) }
  }
  document.addEventListener('keydown', keys, true)
  stayAwake()
  // A project without the helper cannot report a touch (another site's frame is private), but the first one moves focus into the frame.
  const tapped = () => setTimeout(() => {
    if (document.activeElement?.tagName !== 'IFRAME' || !document.activeElement.closest('.viewer')) return
    hold()
    setTimeout(() => { if (running && !exploring) window.focus() }, HOLD_MS)   // take focus back, so a later touch is noticed too
  })
  window.addEventListener('blur', tapped)
  document.addEventListener('visibilitychange', stayAwake)
  try {
    if (getState().phase === 'inside' || getState().phase === 'arrived') { leaveSite(); returnToBridge() }
    // back to the very start of the scene, a short beat on the logo, then the long push-in
    if (window.scrollY > 4) jumpToY(0)
    await dwell(300)
    if (abort) return
    await Promise.race([glideToId('bridge', PUSH_IN_S), until(() => false, (PUSH_IN_S + 0.6) * 1000)])   // the push-in, then a beat to settle
    landOn('bridge')                                                 // however it ended, the camera is on the bridge before the first lock-on
    entry.tour = false
    await wait(200)
    const order = tourOrder().filter((i) => { const w = WORKS[i]; return !(w.offer || w.off || w.embed === false) })   // those leave the page or have nothing to show
    ready = true; emit()
    let pos = 0, quick = false      // quick: arriving by a skip, so no beat on the bridge
    while (pos < order.length && !abort) {
      const i = order[pos]
      let done = false
      if (exploring) { exploring = false; emit() }
      run: {
        if (!quick && !(await until(() => getState().phase === 'idle'))) break run
        // the scroll handler also sets the chosen project from the page position: keep choosing until the two agree
        for (let k = 0; k < 8 && !halted() && getState().idx !== i; k++) { pick(i); await wait(250) }
        await dwell(300 / speed())           // the bridge settles first, centred on the new project
        if (halted()) break run
        const cur = WORKS[getState().idx]
        if (getState().idx !== i || cur.offer || cur.off || cur.embed === false) { done = true; break run }   // never launch something that would leave the page
        pace.k = TOUR_PACE / speed()
        holdUntil = 0
        engage()
        if (!(await until(() => getState().phase === 'inside', 30000))) break run
        if (!(await drive((cur.tourMs ?? PREVIEW_MS) / speed()))) await dwell(6500 / speed(), makeBrowse())
        // the visitor has the site until they press Back to tour; the story is told to stand still, and again every half second in case the helper was still loading
        for (let n = 0; exploring && !halted(); n++) { if (n % 3 === 0) projectWindow()?.postMessage({ source: MSG, type: 'stop' }, '*'); await wait(200) }
        if (halted()) break run
        leaveSite(); await wait(200)
        returnToBridge(true); await dwell(300 / speed())
        done = !halted()
      }
      if (abort) break
      if (skipDir !== 0) {
        // a skip: drop whatever is in progress (lock-on, jump or the open site) and go straight to the neighbour, without the bridge in between
        pos = Math.max(0, pos + skipDir); skipDir = 0
        projectWindow()?.postMessage({ source: MSG, type: 'stop' }, '*')
        returnToBridge(true)
        quick = true
        continue
      }
      if (!done) break                                                        // stalled: end the tour
      quick = false; pos++
    }
  } finally {
    document.removeEventListener('keydown', keys, true)
    window.removeEventListener('blur', tapped); holdUntil = 0
    document.removeEventListener('visibilitychange', stayAwake)
    void awake?.release(); awake = null
    if (getState().phase === 'inside' || getState().phase === 'arrived') { leaveSite(); returnToBridge() }
    const out = leaving
    running = false; abort = false; leaving = false; skipDir = 0; ready = false; exploring = false; pace.k = 1; entry.tour = false; document.documentElement.classList.remove('touring'); emit()
    // the X: the tour ends and the visitor lands in the original site, opening scene, every button back, the game and walk mode a tap away
    if (out) { document.documentElement.classList.add('card-free'); restartScene() }
    tellParent('tour-end', { exit: out })
  }
}

export function stopTour() { abort = true }
/** The tour's X: stop, then hand the visitor the normal site. */
export function exitTour() { if (!running) return; leaving = true; abort = true }
/** Explore: pause the project's story and hand the open site to the visitor. */
export function exploreSite() {
  if (!running || !ready || exploring || getState().phase !== 'inside') return
  exploring = true; emit()
  projectWindow()?.postMessage({ source: MSG, type: 'stop' }, '*')
}
/** Back to tour: the visitor is done exploring, so the tour leaves the site, returns to the bridge and goes on to the next project. */
export function resumeTour() { if (exploring) { exploring = false; emit() } }
/** Jump to the next (1) or previous (-1) project at once. */
export function skipTour(dir: 1 | -1) { if (running && ready) skipDir += dir }
/** « / »: slower (-1) or faster (1). Takes effect on the open project at once, and on the jump to the next. */
export function setTourSpeed(dir: 1 | -1) {
  const n = Math.min(SPEEDS.length - 1, Math.max(0, level + dir))
  if (n === level) return
  level = n; emit()
  projectWindow()?.postMessage({ source: MSG, type: 'speed', k: speed() }, '*')
}
