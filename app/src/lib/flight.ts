import * as THREE from 'three'
import { PLOT_MS, WARP_MS, pace, prefersReduced } from '../config'
import { WORKS, type Work } from '../data/works'
import { entry } from './entry'
import { jumpToId, jumpToY } from './scroll'
import { getState, setState, type Phase } from './store'
import { tp, tpFade } from './teleport'

/** Shared, mutable flight data: read every frame by the scene, never triggers a React render. */
export const flight = {
  warp: 0,                 // 0..1 wormhole intensity
  phaseAt: 0,              // performance.now() when the current phase began
  reticle: null as HTMLElement | null,   // DOM brackets that follow the target on screen
  visible: true,
  snap: false,             // set to drop every transition at once: the next frame is the bridge at rest
  warpColor: 4,            // index into WARP_COLORS: the tunnel's colour for the current launch
}

/** The seven basic colours of the rainbow: the warp tunnel takes one of them at random each launch. */
export const WARP_COLORS = ['#ff2b2b', '#ff8a1f', '#ffe61f', '#1fff5f', '#1f7bff', '#5b2bff', '#c04dff'] as const   // red, orange, yellow, green, blue, indigo, violet
function pickWarpColor() {
  let i = Math.floor(Math.random() * WARP_COLORS.length)
  if (i === flight.warpColor) i = (i + 1 + Math.floor(Math.random() * (WARP_COLORS.length - 1))) % WARP_COLORS.length   // never the same colour twice running
  flight.warpColor = i
}

/** One distant target per project, spread over the sky around the ship. */
export const TARGETS = WORKS.map((_w, i) => {
  // fibonacci spiral over the forward ~270° of sky, so neighbours in the list are not neighbours in space
  const yaw = i * 2.399963 + 0.4
  const pitch = Math.asin(0.62 * (1 - 2 * ((i * 0.618034) % 1)))
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).normalize()
  const dist = 1500 + ((i * 397) % 900)
  return { dir, dist, pos: dir.clone().multiplyScalar(dist), ly: Math.round((dist / 100) * 3.26 * 10) / 10 }
})

let timers: number[] = []
const clear = () => { timers.forEach(clearTimeout); timers = [] }
const go = (phase: Phase) => { flight.phaseAt = performance.now(); setState({ phase }) }

/** How far down the cockpit's scroll (0..1) project `i` sits: the inverse of the pick made in App, first slot held a moment. */
const slotAt = (i: number) => (i === 0 ? 0 : 0.05 + 0.95 * i / (WORKS.length - 1))

/** While the cockpit is pinned, scroll position picks the project: move the page to match a button press. */
function syncScroll(i: number) {
  const el = document.getElementById('bridge'), pin = el?.firstElementChild as HTMLElement | null
  if (!el || !pin) return
  const r = el.getBoundingClientRect()
  if (r.top <= 1) window.scrollTo(0, window.scrollY + r.top + (r.height - pin.offsetHeight) * slotAt(i))
}
export function cycle(dir: 1 | -1, keepScroll = false) {
  const s = getState()
  if (s.phase !== 'idle' || document.documentElement.classList.contains('touring')) return   // the tour chooses the project: a stray swipe or arrow key must not
  const n = WORKS.length
  const i = (s.idx + dir + n) % n
  setState({ idx: i, touched: true })
  if (!keepScroll) syncScroll(i)
}
export function pick(i: number) {
  if (getState().phase !== 'idle') return
  setState({ idx: i, touched: true })
  syncScroll(i)
}

const RETURN_KEY = 'o87:return'
const frameable = (w: Work) => w.embed !== false && !w.off

/** The jump is over: land straight on the live site, with no card in between. */
function land() { flight.warp = 0; openSite() }

/** The free web marketplace offer is not a site: the jump ends in a white-out that clears onto the sign-up form. */
function landOffer() {
  const red = prefersReduced()
  flight.warp = 0
  void tpFade(1, 0, '#ffffff')
  jumpToId('offer')
  go('idle')
  window.setTimeout(() => { void tpFade(0, red ? 0 : 1100) }, 120)
}

let teleporting = false
/** From the landing scene: the sign phases out, a flash cuts to the ship's hall with the Free Web Marketplace panel in front, then the jump begins. */
export async function teleportToOffer() {
  if (teleporting || getState().phase !== 'idle') return
  teleporting = true
  const red = prefersReduced(), i = WORKS.findIndex((w) => w.offer), pause = (ms: number) => new Promise<void>((r) => setTimeout(r, red ? 0 : ms))
  const btn = document.querySelector('.entry__offer') as HTMLElement | null, beam = tp.beam
  // "beam me up": a cone of light comes down round the sign, the sign twinkles out, then the beam draws back up
  if (btn && beam) {
    const r = btn.getBoundingClientRect(), w = Math.max(r.width * 1.6, 260), h = r.top + r.height / 2 + 60    // from the very top of the screen down to just below the sign
    Object.assign(beam.style, { left: r.left + r.width / 2 - w / 2 + 'px', top: '0px', width: w + 'px', height: h + 'px' })
    beam.classList.add('beam--on')
  }
  btn?.classList.add('entry__offer--beam')
  await pause(2400)                                        // the sign has twinkled out
  beam?.classList.add('beam--retract')
  await pause(1400)                                        // the beam has drawn back up
  await tpFade(1, red ? 0 : 800, '#02060d')                // the rest of the scene fades out...
  btn?.classList.remove('entry__offer--beam')
  beam?.classList.remove('beam--on', 'beam--retract')
  const el = document.getElementById('bridge'), pin = el?.firstElementChild as HTMLElement | null
  if (el && pin) jumpToY(el.getBoundingClientRect().top + window.scrollY + (el.offsetHeight - pin.offsetHeight) * i / (WORKS.length - 1))
  setState({ idx: i, touched: true })
  await pause(200)
  await tpFade(0, red ? 0 : 900)                           // ...and the ship's interior fades in on the Free Web Marketplace card
  await pause(900)
  teleporting = false
  engage()
}

function openSite() {
  const w = WORKS[getState().idx]
  if (w.offer) return landOffer()
  if (frameable(w)) return go('inside')
  if (w.off) return go('arrived')            // nothing live to land on: show the card
  // the site refuses framing: leave in this tab, and the card waits for us on the way back
  try { sessionStorage.setItem(RETURN_KEY, String(getState().idx)) } catch { /* private mode */ }
  go('arrived')
  window.location.assign(w.url)
}

/** Coming back to the page from a site that could not be framed: show the card, not the cold bridge. */
export function resumeFromSite() {
  let v: string | null = null
  try { v = sessionStorage.getItem(RETURN_KEY); sessionStorage.removeItem(RETURN_KEY) } catch { /* ignore */ }
  const i = v === null ? -1 : Number(v)
  if (Number.isInteger(i) && i >= 0 && i < WORKS.length) { clear(); flight.warp = 0; setState({ idx: i, touched: true }); go('arrived') }
}

/** Lock on to the selected target, jump through the wormhole, and land on the live site. */
export function engage() {
  if (getState().phase !== 'idle') return
  setState({ touched: true })
  clear()
  pickWarpColor()
  if (prefersReduced()) {            // no travel animation: a short lock readout, then the site
    go('plotting')
    timers.push(window.setTimeout(land, 700))
    return
  }
  go('plotting')
  timers.push(window.setTimeout(() => go('warping'), PLOT_MS * pace.k))
  timers.push(window.setTimeout(land, (PLOT_MS + WARP_MS) * pace.k))
}

/** Open the live site again from the card. */
export const enterSite = openSite
/** Leave the live site: the card appears now, and only now. From walk mode you simply step back out into the desert. */
export function leaveSite() { go(entry.nav ? 'idle' : 'arrived') }

/** Walk mode, a project card touched up close: a white flash from the card, then the ship's display has that project locked and the full warp runs. */
export async function jumpFromWalk(i: number, covered: () => void) {
  if (teleporting || getState().phase !== 'idle') return
  teleporting = true
  const red = prefersReduced(), pause = (ms: number) => new Promise<void>((r) => setTimeout(r, red ? 0 : ms))
  await tpFade(1, red ? 0 : 300, '#ffffff')
  covered()                                  // drop out of walk mode unseen: before the white, this showed the landing view for a moment
  await pause(80)
  setState({ idx: i, touched: true })
  const el = document.getElementById('bridge'), pin = el?.firstElementChild as HTMLElement | null
  if (el && pin) jumpToY(el.getBoundingClientRect().top + window.scrollY + (el.offsetHeight - pin.offsetHeight) * slotAt(i))
  await pause(900)                           // long enough for the ring to bring the chosen card dead ahead
  await tpFade(0, red ? 0 : 500)
  teleporting = false
  engage()
}

/** Back to the bridge from the card. */
export function returnToBridge(snap = false) {
  clear()
  if (snap) flight.snap = true
  flight.warp = 0
  go('idle')
  syncScroll(getState().idx)   // keep the scroll position on the project just visited
}
