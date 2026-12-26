import { forwardRef, useEffect, useState } from 'react'
import { teleportToOffer } from '../../lib/flight'
import { startTour, useTouring } from '../../lib/tour'

const COUNT = 5
/** Once per visit: once the overlay has been put away it does not come back, and the tour never starts by itself again. */
let spent = false

/**
 * The opening overlay: Free offer, Tour and Game, with every other button hidden (html.intro-gate). Left alone, the tour starts itself.
 * A touch outside the three, or any scroll, puts the overlay away for the rest of the visit and brings the site's buttons back.
 */
export const TourGate = forwardRef<HTMLDivElement, { ready: boolean; onGame: () => void }>(function TourGate({ ready, onGame }, ref) {
  const touring = useTouring()
  const [open, setOpen] = useState(() => !spent && !document.documentElement.classList.contains('in-card'))   // the business card has its own buttons
  const [left, setLeft] = useState<number | null>(null)
  const dismiss = () => { spent = true; setOpen(false) }
  useEffect(() => { if (touring) dismiss() }, [touring])
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    root.classList.add('intro-gate')
    const outside = (e: Event) => { if (!(e.target instanceof Element && e.target.closest('.tourgo'))) dismiss() }
    const scroll = () => { if (window.scrollY > 4) dismiss() }
    const key = (e: KeyboardEvent) => { if (!['Tab', 'Shift', 'Enter', ' '].includes(e.key)) dismiss() }
    window.addEventListener('click', outside, true); window.addEventListener('keydown', key)
    window.addEventListener('touchmove', outside, { passive: true }); window.addEventListener('wheel', dismiss, { passive: true }); window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      root.classList.remove('intro-gate')
      window.removeEventListener('click', outside, true); window.removeEventListener('keydown', key)
      window.removeEventListener('touchmove', outside); window.removeEventListener('wheel', dismiss); window.removeEventListener('scroll', scroll)
    }
  }, [open])
  useEffect(() => {
    if (!ready || !open) return
    let n = COUNT
    setLeft(n)
    const stop = () => { clearInterval(id); setLeft(null) }
    // choosing Free offer or Game means the visitor is driving
    const press = (e: Event) => { if (e.target instanceof Element && e.target.closest('.offergo,.gamego')) stop() }
    const id = window.setInterval(() => {
      if (document.hidden) return
      if (--n > 0) return setLeft(n)
      stop()
      if (window.scrollY < 4) void startTour()
    }, 1000)
    window.addEventListener('pointerdown', press)
    return () => { stop(); window.removeEventListener('pointerdown', press) }
  }, [ready, open])
  if (!open) return null
  return (
    <div className="entry__tour" ref={ref}>
      <button type="button" className="tourgo offergo entry__offer" onClick={() => void teleportToOffer()}><span>Claim free offer!</span></button>
      <button type="button" className="tourgo" onClick={() => void startTour()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg><span>Tour</span>
      </button>
      <button type="button" className="tourgo gamego" onClick={() => { dismiss(); onGame() }}><span>Game</span></button>
      <small aria-live="off">{left !== null ? `Starting in ${left}` : matchMedia('(pointer:coarse)').matches ? 'or swipe up to explore' : 'or scroll to explore'}</small>
    </div>
  )
})
