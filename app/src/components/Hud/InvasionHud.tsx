import { useEffect, useRef, useState } from 'react'
import { isCoarse } from '../../config'
import { getInvasion, resetInvasion } from '../../lib/invasion'
import { restartScene } from '../../lib/scroll'
import { Leaderboard } from './Leaderboard'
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
  const now = performance.now()
  const insta = Math.ceil((s.instaUntil - now) / 1000)
  return (
    <div className="inv-hud">
      <div className={'inv-crosshair' + (performance.now() - s.hitAt < 160 ? ' inv-crosshair--hit' : performance.now() - s.shotAt < 90 ? ' inv-crosshair--fire' : '')} aria-hidden>
        <span className="inv-ch-h" />
        <span className="inv-ch-v" />
      </div>
      <div className="inv-health">
        <div className="inv-health-fill" style={{ width: `${(s.health / s.level) * 100}%` }} />
        <span className="inv-health-label">HITS LEFT {s.health} / {s.level}</span>
      </div>
      {now - s.nukeAt < 500 && <div className="inv-nuke" style={{ opacity: 1 - (now - s.nukeAt) / 500 }} />}
      {!s.gameOver && (insta > 0 || now - s.headAt < 700) && (
        <div className="inv-call">{insta > 0 ? `INSTANT KILL ${insta}` : 'HEADSHOT'}</div>
      )}
      <div className="inv-stats">
        <span>LEVEL {s.level}</span>
        <span>KILLS {s.kills}</span>
        {touch ? null : <span>SPACE FIRE · F MELEE</span>}
      </div>
      {touch && !s.gameOver && (
        <button type="button" className="inv-fire" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start() }}
          onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onContextMenu={(e) => e.preventDefault()}>FIRE</button>
      )}
      {touch && !s.gameOver && (
        <button type="button" className="inv-melee" onPointerDown={() => window.dispatchEvent(new Event('o87:melee'))} onContextMenu={(e) => e.preventDefault()}>MELEE</button>
      )}
      {s.gameOver && (
        <div className="inv-gameover">
          <h2>DEFEATED</h2>
          <Leaderboard wave={s.level} kills={s.kills} />
          <button onClick={exitInvasion}>RETURN TO PORTFOLIO</button>
                  </div>
      )}
    </div>
  )
}
