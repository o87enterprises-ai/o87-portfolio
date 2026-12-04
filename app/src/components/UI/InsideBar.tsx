import { WORKS } from '../../data/works'
import { leave } from '../../lib/museum'
import { useStore } from '../../lib/store'

/** Inside a work: open-in-new-tab and a single X (top right). */
export function InsideBar() {
  const phase = useStore((s) => s.phase)
  const cur = useStore((s) => s.cur)
  const show = phase === 'zoom' || phase === 'inside'
  return (
    <>
      <a className="open" id="bar-open" target="_blank" rel="noopener" aria-label="Open this site in a new tab" hidden={phase !== 'inside' || cur < 0} href={cur >= 0 ? WORKS[cur].url : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
      </a>
      <button type="button" className="x" id="bar-leave" aria-label="Close and return to the gallery" hidden={!show} onClick={leave}><span /><span /></button>
    </>
  )
}
