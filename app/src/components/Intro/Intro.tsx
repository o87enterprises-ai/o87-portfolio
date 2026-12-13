import { animate } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { prefersReduced } from '../../config'
import { HOLE_C, HOLE_R, LOGO } from '../../data/logoGeometry'

const SEEN = 'o87:intro'
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Plays once per visit, never on the way back from a project, never with reduced motion. */
function shouldPlay() {
  if (typeof window === 'undefined' || prefersReduced()) return false
  try { return !sessionStorage.getItem(SEEN) && !sessionStorage.getItem('o87:return') } catch { return true }
}

/**
 * Opening shot. We start on a film set, looking at the o87 logo on the studio wall, with lamps, a boom mic and a slate
 * between us and it. The camera pushes forward and flies through the lower loop of the "8" into the cockpit set behind.
 * The wall is a mask with the loop cut out of it, so the live page shows through the hole as it grows.
 */
export function Intro() {
  const [play] = useState(shouldPlay)
  const [done, setDone] = useState(false)
  const root = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), fore = useRef<HTMLDivElement>(null), vig = useRef<HTMLDivElement>(null)
  const [skip, setSkip] = useState<(() => void) | null>(null)

  const g = useMemo(() => {
    if (!play) return null
    const vw = window.innerWidth, vh = window.innerHeight
    const s = Math.min((vw * 0.84) / LOGO.solidW, (vh * 0.5) / LOGO.solidH)
    const dx = (HOLE_C.x - LOGO.cx) * s, dy = (HOLE_C.y - LOGO.cy) * s       // moves the logo's centre to the middle of the screen
    const Hx = vw / 2 + Math.abs(dx) + 30, Hy = vh / 2 + Math.abs(dy) + 30    // half-size of the wall panel around the loop (px)
    const x0 = HOLE_C.x - Hx / s, y0 = HOLE_C.y - Hy / s, w = (2 * Hx) / s, h = (2 * Hy) / s
    const hole = LOGO.hole.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join('') + 'Z'
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" preserveAspectRatio="none"><path fill-rule="evenodd" d="M${x0} ${y0}h${w}v${h}h${-w}Z${hole}"/></svg>`
    const K = Math.max(8, (0.62 * Math.hypot(vw, vh)) / (HOLE_R * s))
    return { s, dx, dy, Hx, Hy, K, mask: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, floorPx: (LOGO.floor - y0) * s }
  }, [play])

  useEffect(() => {
    if (!play || !g) return
    const html = document.documentElement
    html.classList.add('intro-on'); html.style.setProperty('--ip', '0')
    try { sessionStorage.setItem(SEEN, '1') } catch { /* private mode */ }
    let ctl: { stop: () => void; complete: () => void } | null = null, dead = false
    const apply = (t: number) => {
      const q = clamp((t - 0.22) / 0.78), e = Math.pow(q, 2.3), k = Math.exp(Math.log(g.K) * e), m = smooth(0, 0.5, q)
      if (world.current) world.current.style.transform = `translate(${g.dx * (1 - m)}px,${g.dy * (1 - m)}px) scale(${k})`
      if (fore.current) { fore.current.style.transform = `scale(${Math.pow(k, 1.7)})`; fore.current.style.opacity = String(1 - smooth(0.06, 0.5, q)) }
      if (vig.current) vig.current.style.opacity = String(1 - smooth(0.3, 0.9, q))
      html.style.setProperty('--ip', String(e))
    }
    apply(0)
    const start = () => {
      if (dead) return
      root.current?.classList.add('live')
      ctl = animate(0, 1, { duration: 4.4, ease: 'linear', onUpdate: apply, onComplete: () => setDone(true) })
      setSkip(() => () => ctl?.complete())
    }
    let n = 0; const one = () => { if (++n === 2) start() }
    for (const src of [LOGO.src, LOGO.bg]) { const img = new Image(); img.onload = one; img.onerror = one; img.src = src }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') ctl?.complete() }
    window.addEventListener('keydown', key)
    return () => { dead = true; ctl?.stop(); window.removeEventListener('keydown', key); html.classList.remove('intro-on'); html.style.removeProperty('--ip') }
  }, [play, g])

  if (!play || done || !g) return null
  const s = g.s, W = LOGO.w * s, H = LOGO.h * s
  return createPortal(
    <div className="intro" ref={root} aria-hidden={false} onPointerDown={() => skip?.()}>
      <div className="intro__world" ref={world} style={{ width: W, height: H, left: `calc(50% - ${HOLE_C.x * s}px)`, top: `calc(50% - ${HOLE_C.y * s}px)`, transformOrigin: `${HOLE_C.x * s}px ${HOLE_C.y * s}px` }}>
        <div className="intro__wall" aria-hidden="true" style={{ backgroundImage: `url(${LOGO.bg})`, left: HOLE_C.x * s - g.Hx, top: HOLE_C.y * s - g.Hy, width: g.Hx * 2, height: g.Hy * 2, WebkitMaskImage: g.mask, maskImage: g.mask, ['--floor' as string]: g.floorPx + 'px' }} />
        <img className="intro__refl" aria-hidden="true" alt="" src={LOGO.src} draggable={false} style={{ left: 0, top: (2 * LOGO.floor - LOGO.h) * s, width: W, height: H, clipPath: `inset(0 0 ${(LOGO.h - LOGO.floor) * s}px 0)` }} />
        <img className="intro__logo" alt="o87" src={LOGO.src} draggable={false} style={{ width: W, height: H }} />
      </div>

      <div className="intro__fore" ref={fore} aria-hidden="true">
        <i className="beam beam--l" /><i className="beam beam--r" />
        <svg className="lamp lamp--l" viewBox="0 0 120 210"><path d="M8 12 114 0v92L8 80Z" /><rect className="lens" x="4" y="16" width="9" height="60" /><path className="leg" d="M62 88v122M62 150 20 208M62 150l42 58" /></svg>
        <svg className="lamp lamp--r" viewBox="0 0 120 210"><path d="M8 12 114 0v92L8 80Z" /><rect className="lens" x="4" y="16" width="9" height="60" /><path className="leg" d="M62 88v122M62 150 20 208M62 150l42 58" /></svg>
        <svg className="boom" viewBox="0 0 300 80"><path className="pole" d="M300 4 70 44" /><ellipse className="mic" cx="52" cy="48" rx="34" ry="15" /></svg>
        <div className="slate"><span className="rec"><i />REC</span><b>SCENE 87</b><span>TAKE 1 · o87 STUDIOS</span></div>
      </div>
      <div className="intro__vig" ref={vig} aria-hidden="true" />
      <div className="intro__boot" aria-hidden="true" />
      <button type="button" className="intro__skip" onClick={(e) => { e.stopPropagation(); skip?.() }}>Skip ▸</button>
    </div>,
    document.body,
  )
}
