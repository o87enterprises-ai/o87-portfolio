import { forwardRef, useEffect, useState } from 'react'
import { startTour, useTouring } from '../../lib/tour'

const COUNT = 5
/** Once per visit: after the tour has run, or the visitor has chosen to look round alone, it never starts by itself again. */
let spent = false

/** The large Tour button on the opening scene. Visitors need not know how to scroll: left alone, the tour starts itself. */
export const TourGate = forwardRef<HTMLDivElement, { ready: boolean; onGame: () => void }>(function TourGate({ ready, onGame }, ref) {
  const touring = useTouring()
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => { if (touring) { spent = true; setLeft(null) } }, [touring])
  useEffect(() => {
    if (!ready || spent || document.documentElement.classList.contains('in-card')) return   // the business card has its own Tour button
    let n = COUNT
    setLeft(n)
    const stop = () => { spent = true; clearInterval(id); setLeft(null) }
    // scrolling, typing or pressing anything else means the visitor is driving
    const press = (e: Event) => { if (e.target instanceof Element && e.target.closest('button,a') && !e.target.closest('.tourgo:not(.gamego)')) stop() }
    const id = window.setInterval(() => {
      if (document.hidden) return
      if (--n > 0) return setLeft(n)
      stop()
      if (window.scrollY < 4) void startTour()
    }, 1000)
    const events = ['wheel', 'touchmove', 'keydown'] as const
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }))
    window.addEventListener('pointerdown', press)
    return () => { clearInterval(id); events.forEach((e) => window.removeEventListener(e, stop)); window.removeEventListener('pointerdown', press) }
  }, [ready])
  return (
    <div className="entry__tour" ref={ref}>
      <button type="button" className="tourgo" onClick={() => void startTour()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg><span>Tour</span>
      </button>
      <button type="button" className="tourgo gamego" onClick={onGame}><span>Game</span></button>
      <small aria-live="off">{left !== null ? `Starting in ${left}` : matchMedia('(pointer:coarse)').matches ? 'or swipe up to explore' : 'or scroll to explore'}</small>
      {/* kept in place when hidden: if it left, the buttons would drop under the finger and a press on Game would miss */}
      <button type="button" className="entry__tourstay" style={left === null ? { visibility: 'hidden' } : undefined}>or explore it yourself</button>
    </div>
  )
})
