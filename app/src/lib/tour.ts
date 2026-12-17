import { useSyncExternalStore } from 'react'
import { WORKS } from '../data/works'
import { pace } from '../config'
import { engage, leaveSite, pick, returnToBridge } from './flight'

/** How much slower the tour's lock-on and jump run than normal: a slow, cinematic push-in. */
const TOUR_PACE = 2.4
import { scrollToId } from './scroll'
import { getState } from './store'

/** Auto tour: from the bridge, visit every project that can be framed, look round it briefly, come back, go to the next. */
let running = false, abort = false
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

export async function startTour() {
  if (running) return
  running = true; abort = false; pace.k = TOUR_PACE; emit()
  const stop = (e: KeyboardEvent) => { if (e.key === 'Escape') stopTour() }
  document.addEventListener('keydown', stop, true)
  try {
    if (getState().phase === 'inside' || getState().phase === 'arrived') { leaveSite(); returnToBridge() }
    scrollToId('bridge'); await wait(1600)
    for (let i = 0; i < WORKS.length && !abort; i++) {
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
      await dwell(6500, browse)
      if (abort) break
      leaveSite(); await wait(900)
      returnToBridge(); await dwell(1500)
    }
  } finally {
    document.removeEventListener('keydown', stop, true)
    if (getState().phase === 'inside' || getState().phase === 'arrived') { leaveSite(); returnToBridge() }
    running = false; abort = false; pace.k = 1; emit()
  }
}

export function stopTour() { abort = true }
