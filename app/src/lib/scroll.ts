import Lenis from 'lenis'
import { prefersReduced } from '../config'

/* Lenis is used for programmatic, eased scrolling only (smoothWheel off) so the gallery keeps its own wheel handling. */
let lenis: Lenis | null = null
export function initScroll() {
  if (lenis) return
  lenis = new Lenis({ smoothWheel: false, autoRaf: true })
}
export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { duration: prefersReduced() ? 0 : 1.1, immediate: prefersReduced() })
  else el.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth' })
}
export function scrollTop(done?: () => void) {
  if (window.scrollY < 4) { done?.(); return }
  const fin = () => done?.()
  if (lenis) lenis.scrollTo(0, { duration: prefersReduced() ? 0 : 0.9, immediate: prefersReduced(), onComplete: fin })
  else { window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' }); setTimeout(fin, 700) }
}
