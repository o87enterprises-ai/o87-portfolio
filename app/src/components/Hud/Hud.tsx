import { useAnimate } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { PLOT_MS } from '../../config'
import { WORKS } from '../../data/works'
import { TARGETS, engage, pick } from '../../lib/flight'
import { useStore } from '../../lib/store'
import { useReduced } from '../../lib/useReduced'

const pad = (n: number) => String(n).padStart(2, '0')

/** Holographic head-up display laid over the viewport. */
export function Hud() {
  const idx = useStore((s) => s.idx)
  const phase = useStore((s) => s.phase)
  const reduced = useReduced()
  const tap = useRef<{ x: number; y: number } | null>(null)
  const [frame, animate] = useAnimate<HTMLDivElement>()
  const [stage, setStage] = useState<'track' | 'search' | 'lock'>('track')
  // Missile-lock sequence. SEARCH: wide frame sweeps in. TRACK: it ratchets down in steps. LOCK: it snaps onto the target and flashes.
  // Idle: a quick re-acquire every time the target changes.
  useEffect(() => {
    const f = frame.current
    if (!f) return
    const ids: number[] = []
    const stop: Array<{ stop: () => void }> = []
    if (phase === 'plotting' && !reduced) {
      const T = PLOT_MS
      setStage('search')
      ids.push(window.setTimeout(() => setStage('track'), T * 0.22), window.setTimeout(() => setStage('lock'), T * 0.66))
      stop.push(animate(f, { scale: [1.7, 1.7, 1.42, 1.42, 1.2, 1.2, 1.06, 0.93, 1], opacity: [0, 0.75, 0.85, 0.85, 0.95, 1, 1, 1, 1] },
        { duration: T / 1000, times: [0, 0.12, 0.3, 0.42, 0.52, 0.64, 0.66, 0.72, 0.8], ease: 'easeOut' }))
    } else if (phase === 'idle' && !reduced) {
      setStage('track')
      stop.push(animate(f, { scale: [1.32, 1], opacity: [0.2, 1] }, { duration: 0.42, ease: [0.2, 0.8, 0.2, 1] }))
    } else { setStage(phase === 'plotting' ? 'lock' : 'track'); f.style.transform = ''; f.style.opacity = '1' }
    return () => { ids.forEach(clearTimeout); stop.forEach((a) => a.stop()) }
  }, [idx, phase, reduced, animate, frame])
  const w = WORKS[idx], t = TARGETS[idx]
  const busy = phase !== 'idle'
  return (
    <div className={'hud hud--' + phase} aria-label="Ship display">
      <div className={'reticle reticle--' + stage} aria-hidden="true"
        onPointerDown={(e) => { tap.current = { x: e.clientX, y: e.clientY } }}
        onClick={(e) => { const t = tap.current; if (!t || Math.hypot(e.clientX - t.x, e.clientY - t.y) < 12) engage() }}>
        <div className="reticle__pic">{w.img ? <img key={w.n} className="reticle__img" src={w.img} alt="" decoding="async" draggable={false} /> : null}</div>
        <div className="lockframe" ref={frame}>
          <i /><i /><i /><i />
          <u /><u /><u /><u />
        </div>
        <span className="reticle__tag">{w.title}</span>
        <span className="reticle__rng"><em>{stage === 'lock' ? 'LOCK' : stage === 'search' ? 'SRCH' : 'TRK'}</em> {t.ly} LY</span>
      </div>

      <ol className="rail" aria-label="Targets" hidden={busy}>
        {WORKS.map((x, i) => (
          <li key={x.n}><button type="button" className={i === idx ? 'on' : ''} aria-current={i === idx} onClick={() => pick(i)}><b>{pad(i + 1)}</b><span>{x.title}</span></button></li>
        ))}
      </ol>

      <div className="plot" aria-hidden="true">
        <p><span>TGT</span>{w.title}</p>
        <p><span>RNG</span>{t.ly} light-years</p>
        <p><span>DRV</span>Spooling</p>
      </div>

    </div>
  )
}
