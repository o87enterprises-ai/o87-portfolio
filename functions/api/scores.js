// Cloudflare Pages Function: GET/POST /api/scores, the invasion leaderboard (top 10).
// Needs a KV namespace bound to the Pages project as SCORES; without it the game keeps scores on each device.
// ponytail: scores come from the player's browser and can be faked, and two saves in the same instant keep only one.
const read = async (env) => (await env.SCORES.get('top', 'json')) || []
const off = () => Response.json({ error: 'Leaderboard storage is not set up' }, { status: 503 })

export async function onRequestGet({ env }) {
  return env.SCORES ? Response.json({ scores: await read(env) }) : off()
}

export async function onRequestPost({ request, env }) {
  if (!env.SCORES) return off()
  const b = await request.json().catch(() => null)
  const initials = String(b?.initials ?? '').toUpperCase()
  const wave = Number(b?.wave), kills = Number(b?.kills)
  // wave n holds 4 + 2n aliens, so reaching it allows at most the sum of all waves up to it
  const ok = /^[A-Z0-9]{1,3}$/.test(initials) && Number.isInteger(wave) && wave >= 1 && wave <= 200
    && Number.isInteger(kills) && kills >= 0 && kills <= wave * (wave + 5)
  if (!ok) return Response.json({ error: 'Bad score' }, { status: 400 })
  const scores = [...(await read(env)), { initials, wave, kills, score: kills * 100 + wave * 500 }]
    .sort((x, y) => y.score - x.score).slice(0, 10)
  await env.SCORES.put('top', JSON.stringify(scores))
  return Response.json({ scores })
}
