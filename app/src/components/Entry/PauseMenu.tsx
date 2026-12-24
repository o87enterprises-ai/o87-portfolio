import { useState } from 'react'
import { createPortal } from 'react-dom'
import { entry, setSens } from '../../lib/entry'
import { FullScreenButton } from '../../lib/fullscreen'

/** Walk mode and the game, on hold. Drawn on the body, so it sits above the game's own read-outs. */
export function PauseMenu({ resume, exit }: { resume: () => void; exit: () => void }) {
  const [v, setV] = useState(entry.sens)
  return createPortal(
    <div className="pause" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="pause__box">
        <h2>Paused</h2>
        <label>
          <span>Look sensitivity <b>{v.toFixed(1)}×</b></span>
          <input type="range" min="0.2" max="3" step="0.1" value={v} onChange={(e) => { const n = Number(e.target.value); setSens(n); setV(n) }} />
        </label>
        <button type="button" autoFocus onClick={resume}>Resume</button>
        <FullScreenButton className="pause__fs" />
        <button type="button" onClick={exit}>Exit to site</button>
      </div>
    </div>,
    document.body,
  )
}
