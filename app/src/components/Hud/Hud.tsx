import { useAnimate } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { AUTO_MS, PLOT_MS } from '../../config'
import { SECTIONS, WORKS } from '../../data/works'
import { TARGETS, cycle, engage, flight, pick } from '../../lib/flight'
import { getState, useStore } from '../../lib/store'
import { useReduced } from '../../lib/useReduced'

const pad = (n: number) => String(n).padStart(2, '0')
const bearing = (i: number) => {
  const d = TARGETS[i].dir
  const az = (Math.atan2(d.x, -d.z) * 180 / Math.PI + 360) % 360, el = Math.asin(d.y) * 180 / Math.PI
  return `${String(Math.round(az)).padStart(3, '0')}° ${el >= 0 ? '+' : '−'}${Math.abs(Math.round(el))}°`
}

/** Holographic head-up display laid over the viewport. */
export function Hud() {
  const idx = useStore((s) => s.idx)
  const phase = useStore((s) => s.phase)
  const touched = useStore((s) => s.touched)
  const reduced = useReduced()
  const ret = useRef<HTMLDivElement>(null), tap = useRef<{ x: number; y: number } | null>(null)
  const [frame, animate] = useAnimate<HTMLDivElement>()
  const [stage, setStage] = useState<'track' | 'search' | 'lock'>('track')
  useEffect(() => { flight.reticle = ret.current; return () => { flight.reticle = null } }, [])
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
  // until the visitor takes the helm, the ship cycles through the targets on its own
  useEffect(() => {
    if (touched || reduced) return
    const id = window.setInterval(() => { if (!document.hidden && getState().phase === 'idle' && !getState().touched && flight.visible) cycle(1) }, AUTO_MS)
    return () => clearInterval(id)
  }, [touched, reduced])
  const w = WORKS[idx], t = TARGETS[idx], sec = SECTIONS[w.sec]
  const busy = phase !== 'idle'
  return (
    <div className={'hud hud--' + phase} aria-label="Ship display">
      <dl className="hud__tl" aria-hidden="true">
        <div><dt>VSL</dt><dd>MERIDIAN</dd></div>
        <div><dt>SYS</dt><dd>NOMINAL</dd></div>
        <div><dt>DRV</dt><dd>{phase === 'idle' ? 'STANDBY' : phase === 'plotting' ? 'CHARGING' : 'ENGAGED'}</dd></div>
      </dl>
      <dl className="hud__tr" aria-hidden="true">
        <div><dt>CTC</dt><dd>{pad(WORKS.length)}</dd></div>
        <div><dt>SEC</dt><dd>{pad(w.sec + 1)}</dd></div>
        <div><dt>BRG</dt><dd>{bearing(idx)}</dd></div>
      </dl>

      <div className={'reticle reticle--' + stage} ref={ret} aria-hidden="true"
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

      <ol className="tape" aria-label="Contacts" hidden={busy}>
        {WORKS.map((x, i) => (
          <li key={x.n}><button type="button" className={i === idx ? 'on' : ''} aria-label={x.title} aria-current={i === idx} onClick={() => pick(i)} /></li>
        ))}
      </ol>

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
      <div className="jump" aria-hidden="true">JUMP</div>

      <div className="console" hidden={busy}>
        <button type="button" className="step" aria-label="Previous target" onClick={() => cycle(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg></button>
        <div className="console__mid" aria-live="polite">
          <small><b>TGT {pad(idx + 1)}/{pad(WORKS.length)}</b><span>{w.tag}</span></small>
          <strong>{w.title}</strong>
          <span className="console__meta"><i className={'dot ' + w.st} />{w.st === 'live' ? 'LIVE' : 'IN DEV'}<s />{sec.name}<s />{t.ly} LY</span>
          <button id="engage" type="button" className="engage" onClick={engage}><span>Lock &amp; jump</span></button>
        </div>
        <button type="button" className="step" aria-label="Next target" onClick={() => cycle(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
      </div>
      <p className="hint" hidden={busy}>{touched ? 'SWIPE / ← → SELECT · ENTER LOCK' : 'SCANNING · SWIPE OR ← → TO TAKE THE HELM'}</p>
    </div>
  )
}
