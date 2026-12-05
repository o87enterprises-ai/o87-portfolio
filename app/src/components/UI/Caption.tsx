import { SECTIONS, WORKS, sectionPos } from '../../data/works'
import { isCoarse } from '../../config'
import { gotoSection, openWork, step } from '../../lib/museum'
import { useStore } from '../../lib/store'
import { scrollToId } from '../../lib/scroll'

/** Section tabs (top), caption with step arrows (above the ring), hint, and the scroll-down button. */
export function Caption() {
  const ui = useStore((s) => s.ui)
  const idx = useStore((s) => s.idx)
  const hint = useStore((s) => s.hint)
  const w = WORKS[idx], { pos, cnt } = sectionPos(idx)
  return (
    <>
      <nav className="secs" aria-label="Sections" hidden={!ui}>
        {SECTIONS.map((s, k) => (
          <button key={s.name} type="button" className={w.sec === k ? 'on' : ''} onClick={() => gotoSection(k)}>{s.name}</button>
        ))}
      </nav>
      <div className="cap" hidden={!ui} aria-live="polite">
        <button type="button" className="step" aria-label="Previous project" onClick={() => step(-1)}>←</button>
        <div className="cap__mid">
          <small>{SECTIONS[w.sec].name} · {pos} / {cnt}</small>
          <strong>{w.title}</strong>
          <button type="button" className="enter" onClick={() => openWork(idx)}>enter →</button>
        </div>
        <button type="button" className="step" aria-label="Next project" onClick={() => step(1)}>→</button>
      </div>
      <div className={'hint' + (hint ? '' : ' gone')} hidden={!ui}>
        <svg className="hint__swipe" viewBox="0 0 120 32" aria-hidden="true"><path d="M16 8 6 16l10 8M104 8l10 8-10 8M24 16h72" /><circle cx="60" cy="16" r="7" /></svg>
        {isCoarse() ? <><span>swipe left or right for projects</span><span>up or down to look around</span></> : <><span>drag or side-scroll for projects</span><span>scroll up or down to look around</span></>}
      </div>
      <button type="button" className="down" hidden={!ui} aria-label="Scroll down to all projects" onClick={() => scrollToId('projects')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
    </>
  )
}
