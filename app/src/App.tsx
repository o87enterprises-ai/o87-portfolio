import { useEffect, useRef, useState } from 'react'
import { Arrival } from './components/Hud/Arrival'
import { Deck } from './components/Hud/Deck'
import { Entry } from './components/Entry/Entry'
import { Hud } from './components/Hud/Hud'
import { O87Footer } from './components/Footer/O87Footer'
import { FloatingNav } from './components/Nav/FloatingNav'
import { AllProjects } from './components/Sections/AllProjects'
import { MusicPlayer } from './components/Hud/MusicPlayer'
import { TourButton } from './components/Hud/TourButton'
import { exitTour, startTourWhenReady } from './lib/tour'
import { TeleportVeil } from './components/Hud/TeleportVeil'
import { Prim3Offer } from './components/Sections/Prim3Offer'
import { Scene } from './components/Viewport/Scene'
import { Viewer } from './components/Viewer'
import { InvasionHud } from './components/Hud/InvasionHud'
import { InvasionOverlay } from './components/Hud/InvasionOverlay'
import { WORKS } from './data/works'
import { cycle, engage, flight, leaveSite, resumeFromSite } from './lib/flight'
import { resetInvasion } from './lib/invasion'
import { gatesHidden, hideGates, jumpToY, scrollToId } from './lib/scroll'
import { getState, setState, useStore } from './lib/store'

/** Swipe, side-scroll and arrow keys change target; Enter jumps. Vertical gestures still scroll the page. */
function useHelm(stage: HTMLElement | null) {
  useEffect(() => {
    if (!stage) return
    let x0 = 0, y0 = 0, down = false, last = 0
    const pd = (e: PointerEvent) => { if (e.target instanceof Element && e.target.closest('button,a')) return; down = true; x0 = e.clientX; y0 = e.clientY }
    const pu = (e: PointerEvent) => {
      if (!down) return; down = false
      const dx = e.clientX - x0, dy = e.clientY - y0
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) cycle(dx < 0 ? 1 : -1)
    }
    const wh = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) < 6 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return
      e.preventDefault()
      const now = performance.now(); if (now - last < 450) return
      last = now; cycle(e.deltaX > 0 ? 1 : -1)
    }
    const key = (e: KeyboardEvent) => {
      if (getState().phase !== 'idle' || !flight.visible) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (e.key === 'ArrowRight') { cycle(1); e.preventDefault() }
      else if (e.key === 'ArrowLeft') { cycle(-1); e.preventDefault() }
      else if (e.key === 'Enter' && (tag === 'BODY' || tag === 'SECTION')) { engage(); e.preventDefault() }
    }
    stage.addEventListener('pointerdown', pd); window.addEventListener('pointerup', pu)
    stage.addEventListener('wheel', wh, { passive: false }); window.addEventListener('keydown', key)
    return () => { stage.removeEventListener('pointerdown', pd); window.removeEventListener('pointerup', pu); stage.removeEventListener('wheel', wh); window.removeEventListener('keydown', key) }
  }, [stage])
}

export default function App() {
  const [stage, setStage] = useState<HTMLElement | null>(null)
  const phase = useStore((s) => s.phase)
  const idx = useStore((s) => s.idx)
  const root = useRef<HTMLElement | null>(null)
  // framed by the business card (same address, /card/): the card's Tour button sits over the scene, so the site's own buttons stay out of the way until the visitor chooses to explore
  useEffect(() => {
    try { if (window.parent !== window && /^\/card(\/|$)/.test(window.parent.location.pathname)) document.documentElement.classList.add('in-card') } catch { /* not framed by the card */ }
  }, [])
  // the business card (same address, /card/) frames this site and starts the tour from its Tour button
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent || e.data?.source !== 'o87-card') return
      if (e.data.type === 'tour') void startTourWhenReady()
      else if (e.data.type === 'tour-stop') exitTour()
      else if (e.data.type === 'chrome') document.documentElement.classList.toggle('card-free', !!e.data.show)   // the card's "explore it yourself": bring the buttons back
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [])
  useEffect(() => { document.body.dataset.phase = phase }, [phase])
  // back from a site that was opened in this tab (fresh load, or restored from the back/forward cache)
  useEffect(() => {
    resumeFromSite()
    const show = (e: PageTransitionEvent) => { if (e.persisted) resumeFromSite() }
    window.addEventListener('pageshow', show)
    return () => window.removeEventListener('pageshow', show)
  }, [])
  useEffect(() => {
    if (!stage || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((e) => { flight.visible = e[0].isIntersecting })
    io.observe(stage)
    return () => io.disconnect()
  }, [stage])
  useHelm(stage)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || getState().phase !== 'invasion') return
      resetInvasion()
      setState({ phase: 'idle' })
      jumpToY(0)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // at the hard stop, more downward scrolling keeps the projects turning; keep pushing and the Free Web Marketplace button twitches
  useEffect(() => {
    let last = 0, pushes = 0, y0 = 0, off = 0
    const atStop = () => gatesHidden() && getState().phase === 'idle' && flight.visible && window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 3
    const push = () => {
      if (!atStop()) return
      const now = performance.now(); if (now - last < 520) return
      last = now; pushes++; cycle(1, true)
      if (pushes >= 4) {
        const b = document.querySelector('.down'); b?.classList.add('down--nudge')
        clearTimeout(off); off = window.setTimeout(() => { b?.classList.remove('down--nudge'); pushes = 0 }, 3200)
      }
    }
    const wh = (e: WheelEvent) => { if (e.deltaY > 4) push() }
    const ts = (e: TouchEvent) => { y0 = e.touches[0].clientY }
    const tm = (e: TouchEvent) => { if (y0 - e.touches[0].clientY > 14) { y0 = e.touches[0].clientY; push() } }
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') push() }
    window.addEventListener('wheel', wh, { passive: true }); window.addEventListener('touchstart', ts, { passive: true })
    window.addEventListener('touchmove', tm, { passive: true }); window.addEventListener('keydown', key)
    return () => { window.removeEventListener('wheel', wh); window.removeEventListener('touchstart', ts); window.removeEventListener('touchmove', tm); window.removeEventListener('keydown', key); clearTimeout(off) }
  }, [])
  // the cockpit stays pinned while the page scrolls through the projects, once
  useEffect(() => {
    const el = document.getElementById('bridge')
    if (!el || !stage) return
    const on = () => {
      const r = el.getBoundingClientRect(), range = r.height - stage.offsetHeight
      el.classList.toggle('on', r.top <= 2)
      if (r.bottom > window.innerHeight * 1.6) hideGates()          // back inside the cockpit: the hard stop returns
      if (getState().phase !== 'idle') return
      if (r.top > 0) { if (getState().idx !== 0) setState({ idx: 0 }); return }   // arriving from the opening scene: the Free Web Marketplace offer is always the first slot
      if (range <= 0) return
      const i = Math.round(Math.min(1, Math.max(0, (-r.top / range - 0.05) / 0.95)) * (WORKS.length - 1))               // the first slot is held a moment before the ring starts to turn
      if (i !== getState().idx) setState({ idx: i, touched: true })
    }
    on()
    window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [stage])
  return (
    <>
      <FloatingNav />
      <main>
        <Entry />
        <div className="bridge" id="bridge">
        <section className="stage" ref={(el) => { root.current = el; setStage(el) }} aria-label="Spaceship viewport: project targets">
          <h1 className="sr">o87 — a viewport onto everything o87 has built</h1>
          <Scene stage={stage} />
          {phase !== 'invasion' && (
            <div className="window">
              <Hud />
              <button type="button" className="down" aria-label="Free web marketplace: continue to the sign-up form" onClick={() => scrollToId('offer')}>
                <span>Free Web Marketplace</span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
            </div>
          )}
          {phase !== 'invasion' && <Deck />}
        </section>
        </div>
        {/* hard stop: the page ends at the cockpit until something calls scrollToId past it */}
        <div data-gate hidden>
          <Prim3Offer />
          <AllProjects />
        </div>
      </main>
      <div data-gate hidden><p className="skycredit">Sky photo: <a href="https://www.eso.org/public/images/eso0932a/" target="_blank" rel="noopener">ESO/S. Brunier</a>, CC BY 4.0, tinted</p><O87Footer /></div>
      <Arrival />
      <TeleportVeil />
      <MusicPlayer />
      <TourButton />
      {phase === 'inside' ? <Viewer w={WORKS[idx]} close={leaveSite} /> : null}
      {phase === 'invasion' && (<><InvasionOverlay /><InvasionHud /></>)}
    </>
  )
}




