import { useEffect, useState } from 'react'
import { isCoarse } from '../../config'
import { getInvasion, livesFor, resetInvasion } from '../../lib/invasion'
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
  const pull = (down: boolean) => window.dispatchEvent(new CustomEvent('o87:trigger', { detail: down }))
  const touch = isCoarse()
  const s = getInvasion()
  const now = performance.now()
  const insta = Math.ceil((s.instaUntil - now) / 1000)
  const auto = Math.ceil((s.autoUntil - now) / 1000)
  const lives = livesFor(s.level)
  const calls = [insta > 0 && `INSTANT KILL ${insta}`, auto > 0 && `AUTOMATIC ${auto}`].filter(Boolean)
  return (
    <div className="inv-hud">
      <div className={'inv-crosshair' + (performance.now() - s.hitAt < 160 ? ' inv-crosshair--hit' : performance.now() - s.shotAt < 90 ? ' inv-crosshair--fire' : '')} aria-hidden>
        <span className="inv-ch-h" />
        <span className="inv-ch-v" />
      </div>
      <div className="inv-health">
        <div className="inv-health-fill" style={{ width: `${(s.health / lives) * 100}%` }} />
        <span className="inv-health-label">HITS LEFT {s.health} / {lives}</span>
      </div>
      {now - s.nukeAt < 500 && <div className="inv-nuke" style={{ opacity: 1 - (now - s.nukeAt) / 500 }} />}
      {now - s.hurtAt < 450 && <div className="inv-hurt" style={{ opacity: 1 - (now - s.hurtAt) / 450 }} />}
      {!s.gameOver && (calls.length > 0 || now - s.headAt < 700) && (
        <div className="inv-call">{calls.length > 0 ? calls.join(' · ') : 'HEADSHOT'}</div>
      )}
      <div className="inv-stats">
        <span>LEVEL {s.level}</span>
        <span>KILLS {s.kills}</span>
        {s.grenades > 0 && <span>GRENADES {s.grenades}</span>}
        {touch ? null : <span>SPACE FIRE · F MELEE · G GRENADE</span>}
      </div>
      {touch && !s.gameOver && (
        <button type="button" className="inv-fire" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pull(true) }}
          onPointerUp={() => pull(false)} onPointerCancel={() => pull(false)} onLostPointerCapture={() => pull(false)} onContextMenu={(e) => e.preventDefault()}>FIRE</button>
      )}
      {touch && !s.gameOver && (
        <button type="button" className="inv-melee" onPointerDown={() => window.dispatchEvent(new Event('o87:melee'))} onContextMenu={(e) => e.preventDefault()}>MELEE</button>
      )}
      {touch && !s.gameOver && s.grenades > 0 && (
        <button type="button" className="inv-nade" onPointerDown={() => window.dispatchEvent(new Event('o87:grenade'))} onContextMenu={(e) => e.preventDefault()}>NADE {s.grenades}</button>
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
