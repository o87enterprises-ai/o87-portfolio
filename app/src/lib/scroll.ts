import Lenis from 'lenis'
import { prefersReduced } from '../config'

/* Lenis is used for programmatic, eased scrolling only (smoothWheel off) so the gallery keeps its own wheel handling. */
let lenis: Lenis | null = null
// a refresh starts the opening scene over, not wherever the page was; coming back from a site we left for keeps its place
try {
  const nav = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)
  const isBack = nav?.type === 'back_forward'
  if (!isBack) sessionStorage.removeItem('o87:return')
  if (!sessionStorage.getItem('o87:return')) { history.scrollRestoration = 'manual'; window.scrollTo(0, 0) }
} catch { /* private mode */ }
export function initScroll() {
  if (lenis) return
  lenis = new Lenis({ smoothWheel: false, autoRaf: true })
}
/** Show everything past the hard stop at the cockpit. */
export function revealGates() {
  document.querySelectorAll('[data-gate]').forEach((g) => g.removeAttribute('hidden'))
  lenis?.resize()
}
/** Put the hard stop back: nothing past the cockpit until the visitor chooses to continue. */
export function hideGates() {
  const gs = document.querySelectorAll('[data-gate]')
  if (!gs.length || gs[0].hasAttribute('hidden')) return
  gs.forEach((g) => g.setAttribute('hidden', ''))
  lenis?.resize()
}
export const gatesHidden = () => !!document.querySelector('[data-gate][hidden]')
/** Move the page with no easing at all (used under a veil, where the visitor must not see the scroll). */
export function jumpToY(y: number) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
  window.scrollTo(0, y)
}
export function jumpToId(id: string) {
  revealGates()
  const el = document.getElementById(id)
  if (el) jumpToY(el.getBoundingClientRect().top + window.scrollY)
}
export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  if (el.closest('[data-gate]')) {
    document.querySelectorAll('[data-gate]').forEach((g) => g.removeAttribute('hidden'))
    lenis?.resize()
  }
  if (lenis) lenis.scrollTo(el, { duration: prefersReduced() ? 0 : 1.1, immediate: prefersReduced() })
  else el.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth' })
}
/** A slow camera move to a section, as a promise that resolves when it has landed.
 *  The opening scene's camera rides the page scroll, so this is also the push-in. The easing is a gimbal ramp: it leaves
 *  at a crawl, reaches its top speed mid-way and settles in, with no hard start. Frame-rate independent (it follows the clock). */
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2
export function glideToId(id: string, seconds: number, easing: (t: number) => number = easeInOutSine): Promise<void> {
  const el = document.getElementById(id)
  if (!el) return Promise.resolve()
  if (el.closest('[data-gate]')) {
    document.querySelectorAll('[data-gate]').forEach((g) => g.removeAttribute('hidden'))
    lenis?.resize()
  }
  const quick = prefersReduced()
  if (!lenis) { el.scrollIntoView({ behavior: quick ? 'auto' : 'smooth' }); return new Promise((r) => setTimeout(r, quick ? 0 : seconds * 1000)) }
  return new Promise((done) => { lenis!.scrollTo(el, { duration: quick ? 0 : seconds, easing, immediate: quick, force: true, onComplete: () => done() }) })
}
/** Puts the page exactly on a section if a gesture cut a glide short (the opening scene's camera rides the page scroll, so a camera stopped half way would stall the tour). */
export function landOn(id: string) {
  const el = document.getElementById(id)
  if (el && Math.abs(el.getBoundingClientRect().top) > 6) { lenis?.scrollTo(el, { immediate: true, force: true }); window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top) }
}
/** The header logo: rewind the whole opening scene and start again at the logo. */
export function restartScene() {
  // walk mode locks page scrolling: leave it first (Esc is what the scene listens for), then rewind once it has let go
  const walking = document.documentElement.style.overflow === 'hidden'
  if (walking) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  const run = () => {
    const screens = window.scrollY / Math.max(1, window.innerHeight)
    if (lenis && !prefersReduced() && screens > 0.05) lenis.scrollTo(0, { duration: Math.min(2.6, 0.8 + screens * 0.3), force: true })
    else { lenis?.scrollTo(0, { immediate: true, force: true }); window.scrollTo(0, 0) }
  }
  if (walking) setTimeout(run, 60); else run()
}
export function scrollTop(done?: () => void) {
  if (window.scrollY < 4) { done?.(); return }
  const fin = () => done?.()
  if (lenis) lenis.scrollTo(0, { duration: prefersReduced() ? 0 : 0.9, immediate: prefersReduced(), onComplete: fin })
  else { window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' }); setTimeout(fin, 700) }
}

