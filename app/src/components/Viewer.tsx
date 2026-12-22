import { useEffect, useState } from 'react'
import type { Work } from '../data/works'

/** Whether the business card has its page expanded (it outlives one project, so the next one opens already expanded). */
let cardFull = false

/** A launched project, full screen, with the way back always in view. */
export function Viewer({ w, close }: { w: Work; close: () => void }) {
  const [full, setFull] = useState(() => cardFull || !!document.fullscreenElement)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close() } }
    const cls = [[document.documentElement, 'lock'], [document.body, 'inside-mode']] as const
    cls.forEach(([el, c]) => el.classList.add(c))
    document.addEventListener('keydown', key, true)
    const fs = () => setFull(!!document.fullscreenElement)
    const card = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.source === 'o87-card' && e.data.type === 'full-state') { cardFull = !!e.data.on; setFull(cardFull) } }
    window.addEventListener('message', card)
    document.addEventListener('fullscreenchange', fs)
    return () => {
      document.removeEventListener('keydown', key, true); document.removeEventListener('fullscreenchange', fs); window.removeEventListener('message', card)
      cls.forEach(([el, c]) => el.classList.remove(c))
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})   // leaving the project leaves full screen too
    }
  }, [close])
  // On the business card the card page does the expanding (it already has a full-page mode, which also works on phones); anywhere else the whole page goes full screen, so the tour's own controls and the way back stay on screen.
  const inCard = () => { try { return window.parent !== window && document.documentElement.classList.contains('in-card') } catch { return false } }
  const toggleFull = () => {
    if (inCard()) { const on = !full; cardFull = on; window.parent.postMessage({ source: 'o87-portfolio', type: 'fullscreen', on }, location.origin); setFull(on); return }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void document.documentElement.requestFullscreen?.().catch(() => {})
  }
  const canFull = !!document.documentElement.requestFullscreen || inCard()
  return (
    <div className="viewer viewer--land" role="dialog" aria-modal="true" aria-label={w.title} data-lenis-prevent>
      <div className="viewer__bar">
        <button type="button" className="btn btn--solid" onClick={close} autoFocus>← Back</button>
        <strong>{w.title}</strong>
        <a className="btn" href={w.url} target="_blank" rel="noopener" aria-label="Open this site in a new tab">↗</a>
      </div>
      <iframe title={w.title + ' (live)'} src={w.url} sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock" allow="fullscreen; autoplay; xr-spatial-tracking" referrerPolicy="no-referrer" />
      {canFull ? (
        <button type="button" className="viewer__fs" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Expand to full screen'} title={full ? 'Exit full screen' : 'Full screen'}>
          {full ? '⤡ Exit full screen' : '⤢ Full screen'}
        </button>
      ) : null}
    </div>
  )
}
