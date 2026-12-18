import { useEffect, useRef } from 'react'
import { navIn } from '../../lib/entry'

const R = 56 // stick travel, px

/** One touch stick: a zone that catches a finger, a ring where it landed and a knob that follows it. */
function Stick({ side, onMove }: { side: 'l' | 'r'; onMove: (x: number, y: number) => void }) {
  const zone = useRef<HTMLDivElement>(null), base = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const z = zone.current!, b = base.current!, k = knob.current!
    let id = -1, ox = 0, oy = 0
    const set = (x: number, y: number) => {
      const d = Math.hypot(x, y), s = d > R ? R / d : 1
      k.style.transform = `translate(${x * s}px,${y * s}px)`
      onMove((x * s) / R, -(y * s) / R)
    }
    const down = (e: PointerEvent) => {
      if (id !== -1) return
      id = e.pointerId; z.setPointerCapture(id)
      const r = z.getBoundingClientRect()
      // keep the ring clear of the screen edges, where a thumb would trigger the system's back / app-switch gestures
      ox = Math.min(Math.max(e.clientX, r.left + 70), r.right - 70); oy = Math.min(Math.max(e.clientY, r.top + 70), r.bottom - 70); b.style.left = ox - r.left + 'px'; b.style.top = oy - r.top + 'px'; b.style.opacity = '1'; set(0, 0)
    }
    const move = (e: PointerEvent) => { if (e.pointerId === id) set(e.clientX - ox, e.clientY - oy) }
    const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; b.style.opacity = '0.35'; k.style.transform = ''; onMove(0, 0) }
    z.addEventListener('pointerdown', down); z.addEventListener('pointermove', move); z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up)
    return () => { z.removeEventListener('pointerdown', down); z.removeEventListener('pointermove', move); z.removeEventListener('pointerup', up); z.removeEventListener('pointercancel', up); onMove(0, 0) }
  }, [onMove])
  const fixed = side === 'l' ? { left: '22%', top: '58%' } : { left: '78%', top: '58%' }
  return (
    <div className={'navpad__zone navpad__zone--' + side} ref={zone}>
      <div className="navpad__base" ref={base} style={{ ...fixed, opacity: 0.35 }}><div className="navpad__knob" ref={knob} /></div>
    </div>
  )
}

/** Two thumb sticks for phones in landscape: left walks, right looks. */
export function NavPad() {
  const mv = useRef((x: number, y: number) => { navIn.mx = x; navIn.mz = y }).current
  const lk = useRef((x: number, y: number) => { navIn.lx = x; navIn.ly = y }).current
  return (
    <div className="navpad">
      <Stick side="l" onMove={mv} />
      <Stick side="r" onMove={lk} />
    </div>
  )
}
