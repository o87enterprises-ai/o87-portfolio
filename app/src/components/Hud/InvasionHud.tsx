import { useEffect, useState } from 'react'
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
  const s = getInvasion()
  const hpPct = (s.health / s.maxHealth) * 100
  return (
    <div className="inv-hud">
      <div className="inv-crosshair" aria-hidden>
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
      </div>
      {s.gameOver && (
        <div className="inv-gameover">
          <h2>DEFEATED</h2>
          <p>You survived {s.level} wave{s.level === 1 ? '' : 's'} with {s.kills} kills.</p>
          <button onClick={exitInvasion}>RETURN TO PORTFOLIO</button>
          <p>Mouse captured? Press Esc.</p>
        </div>
      )}
    </div>
  )
}
