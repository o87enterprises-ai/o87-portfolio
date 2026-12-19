/* The invasion leaderboard. Shared through /api/scores when the site has its storage bound; otherwise kept on this device. */
export type Score = { initials: string; wave: number; kills: number; score: number }
export type Board = { scores: Score[]; shared: boolean }

const KEY = 'o87:scores'
export const scoreOf = (wave: number, kills: number) => kills * 100 + wave * 500

function local(): Score[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v as Score[] : [] } catch { return [] }
}
async function remote(init?: RequestInit): Promise<Score[] | null> {
  try {
    const r = await fetch('/api/scores', init)
    const v = r.ok ? await r.json() as { scores?: Score[] } : null
    return v && Array.isArray(v.scores) ? v.scores : null
  } catch { return null }
}

export async function loadBoard(): Promise<Board> {
  const s = await remote()
  return s ? { scores: s, shared: true } : { scores: local(), shared: false }
}
export async function saveScore(initials: string, wave: number, kills: number): Promise<Board> {
  const mine = { initials, wave, kills, score: scoreOf(wave, kills) }
  const top = [...local(), mine].sort((a, b) => b.score - a.score).slice(0, 10)
  try { localStorage.setItem(KEY, JSON.stringify(top)) } catch { /* private mode */ }
  const s = await remote({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initials, wave, kills }) })
  return s ? { scores: s, shared: true } : { scores: top, shared: false }
}
