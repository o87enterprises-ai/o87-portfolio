import { ACTIVE_SCALE, ITEM_COUNT, ORBIT_SPEED, TAU } from '../../config'
import { N } from '../../data/works'
import { floatIdx } from '../../lib/museum'

/** Place every node on the ring. The ring is an ellipse seen at a low angle; the node in front is the current work.
 *  Driven by the same continuous index the room's camera uses, so ring and room always turn together. */
export function layoutRing(box: HTMLElement, nodes: (HTMLElement | null)[], now: number, size: number) {
  const w = box.clientWidth, h = box.clientHeight
  if (!w || !h) return
  const f = floatIdx(), cx = w / 2, cy = h / 2
  const rx = Math.min(w / 2 - size / 2 - 6, w < 700 ? 600 : Math.max(380, w * 0.3)), ry = Math.max(8, Math.min(h / 2 - size * ACTIVE_SCALE / 2 - 2, rx * 0.3))
  const sway = Math.sin((now / 1000) * ORBIT_SPEED * TAU) * 0.035      // idle drift
  const step = TAU / ITEM_COUNT
  for (let k = 0; k < N; k++) {
    const el = nodes[k]; if (!el) continue
    let d = k - f; d = ((((d + N / 2) % N) + N) % N) - N / 2              // signed distance round the ring
    const ad = Math.abs(d), th = Math.PI / 2 - d * step + sway
    const front = (Math.sin(th) + 1) / 2                                  // 1 at the front, 0 at the back
    const act = Math.max(0, 1 - ad * 1.6)                                  // 1 when this work is the one you face
    const s = (0.58 + 0.42 * front) * (1 + (ACTIVE_SCALE - 1) * act)
    const vis = Math.max(0, Math.min(1, 4 - ad))                           // only ~ITEM_COUNT nodes are on the ring at once
    el.style.transform = `translate(${(cx + Math.cos(th) * rx - size / 2).toFixed(1)}px,${(cy + Math.sin(th) * ry - size / 2).toFixed(1)}px) scale(${s.toFixed(3)})`
    el.style.opacity = String(vis * (0.4 + 0.6 * front))
    el.style.zIndex = String(10 + Math.round(front * 20 + act * 20))
    el.style.pointerEvents = vis > 0.5 ? 'auto' : 'none'
    el.style.setProperty('--act', act.toFixed(3))
    el.classList.toggle('is-active', act > 0.6)
  }
}
