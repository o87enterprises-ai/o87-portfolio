import { SECTIONS, WORKS } from '../../data/works'
import { TARGETS, cycle, engage, pick } from '../../lib/flight'
import { useStore } from '../../lib/store'

const pad = (n: number) => String(n).padStart(2, '0')

/** Instrument deck below the window: scope, target console, systems and the contact tape. */
export function Deck() {
  const idx = useStore((s) => s.idx)
  const phase = useStore((s) => s.phase)
  const touched = useStore((s) => s.touched)
  const w = WORKS[idx], t = TARGETS[idx], sec = SECTIONS[w.sec]
  const busy = phase !== 'idle'
  return (
    <div className={'deck deck--' + phase}>
      <div className="console">
        <button type="button" className="step" aria-label="Previous target" disabled={busy} onClick={() => cycle(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg></button>
        <div className="console__mid" aria-live="polite">
          <small><b>TGT {pad(idx + 1)}/{pad(WORKS.length)}</b><span>{w.tag}</span></small>
          <strong>{w.title}</strong>
          <span className="console__meta"><i className={'dot ' + w.st} />{w.st === 'live' ? 'LIVE' : 'IN DEV'}<s />{sec.name}<s />{t.ly} LY</span>
          <button id="engage" type="button" className="engage" disabled={busy} onClick={engage}>
            <span>{phase === 'idle' ? 'Lock & jump' : phase === 'plotting' ? 'Locking' : 'Engaged'}</span>
          </button>
        </div>
        <button type="button" className="step" aria-label="Next target" disabled={busy} onClick={() => cycle(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
      </div>

      <ol className="tape" aria-label="Contacts">
        {WORKS.map((x, i) => (
          <li key={x.n}><button type="button" className={i === idx ? 'on' : ''} aria-label={x.title} aria-current={i === idx} disabled={busy} onClick={() => pick(i)} /></li>
        ))}
      </ol>

      <div className="deck__foot">
        <span className="leds" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
        <p className="hint">{busy ? 'TARGET LOCKED · DRIVE SPOOLING' : touched ? 'TAP TARGET OR LOCK · SWIPE / ← → SELECT' : 'SCANNING · TAP THE TARGET TO JUMP'}</p>
      </div>
    </div>
  )
}
