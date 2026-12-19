import { useEffect, useState, type FormEvent } from 'react'
import { loadBoard, saveScore, scoreOf, type Board } from '../../lib/scores'

/** Shown after death: your final score, a box for your initials, and the top ten. */
export function Leaderboard({ wave, kills }: { wave: number; kills: number }) {
  const [board, setBoard] = useState<Board | null>(null)
  const [initials, setInitials] = useState('')
  const [saved, setSaved] = useState(false)
  useEffect(() => { void loadBoard().then((b) => setBoard((old) => old ?? b)) }, [])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!initials || saved) return
    setSaved(true)
    void saveScore(initials, wave, kills).then(setBoard)
  }
  return (
    <div className="inv-board">
      <p>SCORE {scoreOf(wave, kills)} · LEVEL {wave} · {kills} KILLS</p>
      {saved ? <p>Saved.</p> : (
        <form onSubmit={submit}>
          <input value={initials} onChange={(e) => setInitials(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3))}
            placeholder="AAA" aria-label="Your initials" autoComplete="off" />
          <button type="submit">SAVE</button>
        </form>
      )}
      {board && board.scores.length > 0 && (
        <table>
          <thead><tr><th>#</th><th>NAME</th><th>LEVEL</th><th>KILLS</th><th>SCORE</th></tr></thead>
          <tbody>{board.scores.map((s, i) => <tr key={i}><td>{i + 1}</td><td>{s.initials}</td><td>{s.wave}</td><td>{s.kills}</td><td>{s.score}</td></tr>)}</tbody>
        </table>
      )}
      {board && <small>{board.shared ? 'Everyone who plays' : 'Scores on this device'}</small>}
    </div>
  )
}
