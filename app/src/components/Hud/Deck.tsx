import { SECTIONS, WORKS } from '../../data/works'
import { TARGETS, cycle, engage, pick } from '../../lib/flight'
import { useStore } from '../../lib/store'

const pad = (n: number) => String(n).padStart(2, '0')

/** Contact scope: every project as a blip, placed by bearing and range; the selected one pulses. */
function Radar({ idx }: { idx: number }) {
  return (
    <div className="screen radar" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <rect x="4" y="4" width="92" height="92" /><rect x="20" y="20" width="60" height="60" /><rect x="36" y="36" width="28" height="28" />
        <path d="M50 4v92M4 50h92" />
        {TARGETS.map((t, i) => {
          const az = Math.atan2(t.dir.x, -t.dir.z), r = 12 + 32 * ((t.dist - 1500) / 900)
          const s = i === idx ? 7 : 4
          return <rect key={i} className={i === idx ? 'blip on' : 'blip'} x={50 + r * Math.sin(az) - s / 2} y={50 - r * Math.cos(az) - s / 2} width={s} height={s} />
        })}
      </svg>
      <i className="sweep" />
      <b>SCOPE</b>
    </div>
  )
}

/** Ship systems: the drive bar fills as the jump is prepared. */
function Systems({ phase }: { phase: string }) {
  const drv = phase === 'idle' ? 12 : phase === 'plotting' ? 64 : 100
  const rows: [string, number, string][] = [['PWR', 86, 'a'], ['SHD', 100, 'b'], ['DRV', drv, '']]
  return (
    <div className="screen sys" aria-hidden="true">
      {rows.map(([k, v, c]) => (
        <p key={k}><span>{k}</span><em className={'bar ' + c}><b style={{ width: v + '%' }} /></em><u>{pad(v)}</u></p>
      ))}
      <b>SYSTEMS</b>
    </div>
  )
}

/** Instrument deck below the window: scope, target console, systems and the contact tape. */
export function Deck() {
  const idx = useStore((s) => s.idx)
  const phase = useStore((s) => s.phase)
  const touched = useStore((s) => s.touched)
  const w = WORKS[idx], t = TARGETS[idx], sec = SECTIONS[w.sec]
  const busy = phase !== 'idle'
  return (
    <div className={'deck deck--' + phase}>
      <Radar idx={idx} />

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

      <Systems phase={phase} />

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
