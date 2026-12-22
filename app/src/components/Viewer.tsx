import { useEffect } from 'react'
import type { Work } from '../data/works'
import { FullScreenButton } from '../lib/fullscreen'

/** A launched project, full screen, with the way back always in view. */
export function Viewer({ w, close }: { w: Work; close: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close() } }
    const cls = [[document.documentElement, 'lock'], [document.body, 'inside-mode']] as const
    cls.forEach(([el, c]) => el.classList.add(c))
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      cls.forEach(([el, c]) => el.classList.remove(c))
      if (document.fullscreenElement && !document.documentElement.classList.contains('touring')) void document.exitFullscreen().catch(() => {})   // leaving the project leaves full screen too, except mid-tour
    }
  }, [close])
  return (
    <div className="viewer viewer--land" role="dialog" aria-modal="true" aria-label={w.title} data-lenis-prevent>
      <div className="viewer__bar">
        <button type="button" className="btn btn--solid" onClick={close} autoFocus>← Back</button>
        <strong>{w.title}</strong>
        <a className="btn" href={w.url} target="_blank" rel="noopener" aria-label="Open this site in a new tab">↗</a>
      </div>
      <iframe title={w.title + ' (live)'} src={w.url} sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock" allow="fullscreen; autoplay; xr-spatial-tracking" referrerPolicy="no-referrer" />
      <FullScreenButton />
    </div>
  )
}
