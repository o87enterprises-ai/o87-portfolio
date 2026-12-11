import * as THREE from 'three'
import { PLOT_MS, WARP_MS, prefersReduced } from '../config'
import { WORKS } from '../data/works'
import { getState, setState } from './store'

/** Shared, mutable flight data: read every frame by the scene, never triggers a React render. */
export const flight = {
  warp: 0,                 // 0..1 wormhole intensity
  phaseAt: 0,              // performance.now() when the current phase began
  reticle: null as HTMLElement | null,   // DOM brackets that follow the target on screen
  course: null as SVGLineElement | null, // plotted course line
  visible: true,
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
const go = (phase: 'idle' | 'plotting' | 'warping' | 'arrived') => { flight.phaseAt = performance.now(); setState({ phase }) }

export function cycle(dir: 1 | -1) {
  const s = getState()
  if (s.phase !== 'idle') return
  const n = WORKS.length
  setState({ idx: (s.idx + dir + n) % n, touched: true })
}
export function pick(i: number) {
  if (getState().phase !== 'idle') return
  setState({ idx: i, touched: true })
}

/** Plot a course to the selected target, jump through the wormhole, then reveal the project. */
export function engage() {
  if (getState().phase !== 'idle') return
  setState({ touched: true })
  clear()
  if (prefersReduced()) {            // no travel animation: a short fade, then the project
    go('plotting')
    timers.push(window.setTimeout(() => { flight.warp = 0; go('arrived') }, 700))
    return
  }
  go('plotting')
  timers.push(window.setTimeout(() => go('warping'), PLOT_MS))
  timers.push(window.setTimeout(() => { flight.warp = 0; go('arrived') }, PLOT_MS + WARP_MS))
}

/** Back to the bridge from a revealed project. */
export function returnToBridge() {
  clear()
  flight.warp = 0
  go('idle')
}
