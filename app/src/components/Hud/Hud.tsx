import { useEffect, useRef } from 'react'
import { AUTO_MS } from '../../config'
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
  const ret = useRef<HTMLDivElement>(null), course = useRef<SVGLineElement>(null)
  useEffect(() => { flight.reticle = ret.current; flight.course = course.current; return () => { flight.reticle = null; flight.course = null } }, [])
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
      <div className="hud__tl" aria-hidden="true"><b>O87 · VESSEL MERIDIAN</b><span>SYS NOMINAL</span><span>DRIVE {phase === 'idle' ? 'STANDBY' : phase === 'plotting' ? 'CHARGING' : 'ENGAGED'}</span></div>
      <div className="hud__tr" aria-hidden="true"><b>{WORKS.length} CONTACTS</b><span>SECTOR {pad(w.sec + 1)}</span><span>BRG {bearing(idx)}</span></div>

      <div className="reticle" ref={ret} aria-hidden="true">
        {w.img ? <img key={w.n} className="reticle__img" src={w.img} alt="" decoding="async" draggable={false} /> : null}
        <i /><i /><i /><i />
        <span className="reticle__tag">{w.title}</span>
        <span className="reticle__rng">{t.ly} LY</span>
      </div>
      <svg className="course" aria-hidden="true"><line ref={course} /></svg>

      <ol className="rail" aria-label="Targets" hidden={busy}>
        {WORKS.map((x, i) => (
          <li key={x.n}><button type="button" className={i === idx ? 'on' : ''} aria-current={i === idx} onClick={() => pick(i)}><b>{pad(i + 1)}</b><span>{x.title}</span></button></li>
        ))}
      </ol>

      <div className="plot" aria-hidden="true">
        <p>Target locked · {w.title}</p>
        <p>Plotting course · {t.ly} light-years</p>
        <p>Spooling drive</p>
      </div>
      <div className="jump" aria-hidden="true">JUMP</div>

      <div className="console" hidden={busy}>
        <button type="button" className="step" aria-label="Previous target" onClick={() => cycle(-1)}>←</button>
        <div className="console__mid" aria-live="polite">
          <small>Target {pad(idx + 1)} / {pad(WORKS.length)} · {sec.name} · {w.tag}</small>
          <strong>{w.title}</strong>
          <span className="console__meta"><i className={'dot ' + w.st} />{w.st === 'live' ? 'Live' : 'In development'} · {t.ly} LY</span>
          <button id="engage" type="button" className="engage" onClick={engage}>Plot course &amp; jump</button>
        </div>
        <button type="button" className="step" aria-label="Next target" onClick={() => cycle(1)}>→</button>
      </div>
      <p className="hint" hidden={busy}>{touched ? '← → change target · Enter to jump' : 'Scanning contacts · swipe or use ← → to take the helm'}</p>
    </div>
  )
}
