import { WORKS } from '../../data/works'
import { cycle, engage } from '../../lib/flight'
import { useStore } from '../../lib/store'
import { scrollToId } from '../../lib/scroll'

const pad = (n: number) => String(n).padStart(2, '0')

/** Full-viewport interstitial between the cockpit stage and the projects list. */
export function HubSection() {
  const idx = useStore((s) => s.idx)
  const phase = useStore((s) => s.phase)
  const w = WORKS[idx]
  const busy = phase !== 'idle'

  return (
    <section id="hub" className={'hub' + (busy ? ' hub--busy' : '')} aria-label="Mission control">
      {/* corner HUD readouts */}
      <div className="hub__tl" aria-hidden="true">
        <b>O87 · VESSEL MERIDIAN</b>
        <span>SYS NOMINAL</span>
        <span>CONTACTS {WORKS.length}</span>
      </div>
      <div className="hub__tr" aria-hidden="true">
        <b>TARGET {pad(idx + 1)} / {pad(WORKS.length)}</b>
        <span>{w.tag}</span>
        <span>{w.st === 'live' ? 'LIVE' : 'IN DEV'}</span>
      </div>

      {/* corner brackets */}
      <div className="hub__frame" aria-hidden="true">
        <i className="hub__c hub__c--tl" /><i className="hub__c hub__c--tr" />
        <i className="hub__c hub__c--bl" /><i className="hub__c hub__c--br" />
      </div>

      {/* centred console */}
      <div className="hub__console" hidden={busy}>
        <button type="button" className="step" aria-label="Previous target" onClick={() => cycle(-1)}>←</button>
        <div className="hub__mid">
          <small>Select a contact · swipe or use ← →</small>
          <strong>{w.title}</strong>
          <span className="console__meta">
            <i className={'dot ' + w.st} />
            {w.st === 'live' ? 'Live' : 'In development'}
          </span>
          <button type="button" className="engage" onClick={engage}>Plot course &amp; jump</button>
        </div>
        <button type="button" className="step" aria-label="Next target" onClick={() => cycle(1)}>→</button>
      </div>

      {/* on to the list */}
      <button
        type="button"
        className="hub__scroll"
        aria-label="Continue to all projects"
        onClick={() => scrollToId('projects')}
      >
        Keep Scrolling
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    </section>
  )
}
