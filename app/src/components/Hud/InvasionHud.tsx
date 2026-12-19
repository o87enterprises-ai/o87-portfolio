import { useEffect, useRef, useState } from 'react'
import { isCoarse } from '../../config'
import { getInvasion, resetInvasion } from '../../lib/invasion'
import { restartScene } from '../../lib/scroll'
import { setState } from '../../lib/store'

function exitInvasion() {
  resetInvasion()
  setState({ phase: 'idle' })
  restartScene()   // leaves walk mode, then rewinds to the outside shot with the Play button
}

export function InvasionHud() {
  const [, setN] = useState(0)
  useEffect(() => {
    let raf = 0
    const loop = () => { setN((n) => n + 1); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  // the touch trigger: one shot on press, a steady stream while held
  const held = useRef(0)
  const stop = () => clearInterval(held.current)
  const start = () => {
    stop()
    const fire = () => window.dispatchEvent(new Event('o87:fire'))
    fire(); held.current = window.setInterval(fire, 220)
  }
  useEffect(() => stop, [])
  const touch = isCoarse()
  const s = getInvasion()
  const hpPct = (s.health / s.maxHealth) * 100
  return (
    <div className="inv-hud">
      <div className={'inv-crosshair' + (performance.now() - s.hitAt < 160 ? ' inv-crosshair--hit' : performance.now() - s.shotAt < 90 ? ' inv-crosshair--fire' : '')} aria-hidden>
        <span className="inv-ch-h" />
        <span className="inv-ch-v" />
      </div>
      <div className="inv-health">
        <div className="inv-health-fill" style={{ width: `${hpPct}%` }} />
        <span className="inv-health-label">HP {Math.ceil(s.health)}</span>
      </div>
      <div className="inv-stats">
        <span>WAVE {s.level}</span>
        <span>KILLS {s.kills}</span>
        {touch ? null : <span>SPACE TO FIRE</span>}
      </div>
      {touch && !s.gameOver && (
        <button type="button" className="inv-fire" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start() }}
          onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onContextMenu={(e) => e.preventDefault()}>FIRE</button>
      )}
      {s.gameOver && (
        <div className="inv-gameover">
          <h2>DEFEATED</h2>
          <p>You survived {s.level} wave{s.level === 1 ? '' : 's'} with {s.kills} kills.</p>
          <button onClick={exitInvasion}>RETURN TO PORTFOLIO</button>
          {touch ? null : <p>Mouse captured? Press Esc.</p>}
        </div>
      )}
    </div>
  )
}
