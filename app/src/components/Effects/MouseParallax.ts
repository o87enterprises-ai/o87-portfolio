import type { PerspectiveCamera } from 'three'
import { isCoarse } from '../../config'
import { getState } from '../../lib/store'
import { nav } from '../../lib/museum'

let px = 0, py = 0
/** Pointer parallax: the room leans slightly toward the cursor. Applied after the gallery sets the camera pose. */
export function applyParallax(camera: PerspectiveCamera, dt: number) {
  const ph = getState().phase
  const on = !isCoarse() && nav.mouse.in && !nav.dragging && (ph === 'walk' || ph === 'intro')
  const k = 1 - Math.exp(-dt * 5)
  px += ((on ? -nav.mouse.x * 0.06 : 0) - px) * k
  py += ((on ? -nav.mouse.y * 0.014 : 0) - py) * k
  if (ph === 'walk' || ph === 'intro') { camera.rotation.y += px; camera.rotation.x += py }
}
