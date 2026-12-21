import { useSyncExternalStore } from 'react'
import { WORKS } from '../data/works'
import { pace } from '../config'
import { engage, leaveSite, pick, returnToBridge } from './flight'

/** How much slower the tour's lock-on and jump run than normal: a slow, cinematic push-in. */
const TOUR_PACE = 2.4
/** The opening camera push-in (logo, under the saucer, into the cockpit). It used to take 1.1 s: now half the speed, on a smooth ramp. */
const PUSH_IN_S = 7.5
import { glideToId, jumpToY, restartScene } from './scroll'
import { entry } from './entry'
import { getState } from './store'

/** Auto tour: from the bridge, visit every project that can be framed, look round it briefly, come back, go to the next. */
let running = false, abort = false, leaving = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
export const touring = () => running
export const useTouring = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, touring, touring)

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** Resolves true when `ok()` turns true, false if the tour is stopped or it takes longer than `ms`. */
async function until(ok: () => boolean, ms = 12000) {
  for (let t = 0; t < ms && !abort; t += 100) { if (ok()) return true; await wait(100) }
  return !abort && ok()
}
/** Sleeps in short steps so Stop is felt at once. */
async function dwell(ms: number, every?: (t: number) => void) {
  for (let t = 0; t < ms && !abort; t += 250) { every?.(t); await wait(250) }
}

/** Scroll the open project down and back up. Only possible when the site is on our own origin: browsers do not let a page drive another site's frame. */
function browse(t: number) {
  const f = document.querySelector('.viewer iframe') as HTMLIFrameElement | null
  try {
    const w = f?.contentWindow
    if (!w) return
    if (t === 1000 || t === 2250 || t === 3500) w.scrollBy({ top: Math.round(w.innerHeight * 0.7), behavior: 'smooth' })
    if (t === 4750) w.scrollTo({ top: 0, behavior: 'smooth' })
  } catch { /* another origin: just look */ }
}

/** The tour's order: Natural Beauty, Truegle, the client projects (Bo Wimbley first), the subscription services, then everything else in the order of the target rail. */
const TOUR_FIRST = ['Natural Beauty', 'Truegle', 'Bo Wimbley', 'AddieBear Realty', 'NW Siding', 'Willamette Valley Outfitters', 'Optimo Prim3', 'GenieList', "Clip'd", 'Aura']
const tourOrder = () => {
  const lead = TOUR_FIRST.map((t) => WORKS.findIndex((w) => w.title === t)).filter((i) => i >= 0)
  return [...lead, ...WORKS.map((_, i) => i).filter((i) => !lead.includes(i))]
}

/** Each project carries a small helper (o87-tour-agent.js). Browsers will not let this page scroll or click inside another
 *  site's frame, so the helper does it from within on our command: it scrolls the whole page, lets every animation play and
 *  presses the buttons that carry the story on. Resolves true when the helper took the project and finished, false when
 *  the project has no helper (the caller then falls back to a short look). */
const MSG = 'o87-tour'
async function drive(maxMs = 180000): Promise<boolean> {
  const win = (document.querySelector('.viewer iframe') as HTMLIFrameElement | null)?.contentWindow
  if (!win) return false
  let answered = false, finished = false
  const on = (e: MessageEvent) => {
    if (e.source !== win || e.data?.source !== MSG) return
    answered = true
    if (e.data.type === 'done') finished = true
  }
  window.addEventListener('message', on)
  try {
    // the project may still be loading: ask until its helper answers (up to 6 s)
    for (let t = 0; t < 6000 && !answered && !abort; t += 400) { win.postMessage({ source: MSG, type: 'start' }, '*'); await wait(400) }
    if (!answered) return false
    for (let t = 0; t < maxMs && !finished && !abort; t += 200) await wait(200)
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

export async function startTour() {
  if (running) return
  running = true; abort = false; leaving = false; pace.k = TOUR_PACE; entry.tour = true; document.documentElement.classList.add('touring'); emit(); tellParent('tour-start')
  const stop = (e: KeyboardEvent) => { if (e.key === 'Escape') exitTour() }
  document.addEventListener('keydown', stop, true)
  try {
    if (getState().phase === 'inside' || getState().phase === 'arrived') { leaveSite(); returnToBridge() }
    // back to the very start of the scene, a short beat on the logo, then the long push-in
    if (window.scrollY > 4) jumpToY(0)
    await dwell(1200)
    if (abort) return
    await Promise.race([glideToId('bridge', PUSH_IN_S), until(() => false, (PUSH_IN_S + 3) * 1000)])   // the push-in, then a beat to settle
    entry.tour = false
    await wait(700)
    for (const i of tourOrder()) {
      if (abort) break
      const w = WORKS[i]
      if (w.offer || w.off || w.embed === false) continue                     // those leave the page or have nothing to show
      if (!(await until(() => getState().phase === 'idle'))) break
      // the scroll handler also sets the chosen project from the page position: keep choosing until the two agree
      for (let k = 0; k < 8 && !abort && getState().idx !== i; k++) { pick(i); await wait(250) }
      await dwell(1100)
      const cur = WORKS[getState().idx]
      if (abort || getState().idx !== i || cur.offer || cur.off || cur.embed === false) continue   // never launch something that would leave the page
      engage()
      if (!(await until(() => getState().phase === 'inside', 30000))) break
      if (!(await drive())) await dwell(6500, browse)
      if (abort) break
      leaveSite(); await wait(900)
      returnToBridge(); await dwell(1500)
    }
  } finally {
    document.removeEventListener('keydown', stop, true)
    if (getState().phase === 'inside' || getState().phase === 'arrived') { leaveSite(); returnToBridge() }
    const out = leaving
    running = false; abort = false; leaving = false; pace.k = 1; entry.tour = false; document.documentElement.classList.remove('touring'); emit()
    // the X: the tour ends and the visitor lands in the original site, opening scene, every button back, the game and walk mode a tap away
    if (out) { document.documentElement.classList.add('card-free'); restartScene() }
    tellParent('tour-end', { exit: out })
  }
}

export function stopTour() { abort = true }
/** The tour's X: stop, then hand the visitor the normal site. */
export function exitTour() { if (!running) return; leaving = true; abort = true }
