/** A full-screen veil for teleport-style cuts: the component registers its element, and flight code fades it. */
export const tp = { el: null as HTMLElement | null, beam: null as HTMLElement | null }

export function tpFade(to: 0 | 1, ms: number, color?: string): Promise<void> {
  const el = tp.el
  if (!el) return Promise.resolve()
  if (color) el.style.background = color
  el.style.transition = ms ? `opacity ${ms}ms ease` : 'none'
  void el.offsetWidth                                   // commit the transition before changing the target
  el.style.opacity = String(to)
  return new Promise((r) => setTimeout(r, ms))
}
