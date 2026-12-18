// Cloudflare Pages Function: POST /api/inquiry emails the offer form through Resend.
// Needs the RESEND_API_KEY secret on the Pages project.
const TO = 'o87enterprises@gmail.com' // the Resend account owner; Gmail forwards these on
const FIELDS = ['name', 'phone', 'email', 'message', 'referral']

export async function onRequestPost({ request, env }) {
  const b = await request.json().catch(() => null)
  if (!b) return Response.json({ error: 'Bad request' }, { status: 400 })
  if (b._honey) return Response.json({ ok: true }) // bot: drop silently
  const v = Object.fromEntries(FIELDS.map((k) => [k, String(b[k] ?? '').trim().slice(0, 2000)]))
  if (!v.name || !v.message || !/^\S+@\S+\.\S+$/.test(v.email)) {
    return Response.json({ error: 'Please fill in your name, email and what you want to build.' }, { status: 400 })
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'o87 Portfolio <onboarding@resend.dev>',
      to: [TO],
      reply_to: v.email,
      subject: 'Free web marketplace inquiry',
      text: FIELDS.map((k) => `${k}: ${v[k]}`).join('\n'),
    }),
  })
  if (!res.ok) {
    console.error('resend', res.status, await res.text())
    return Response.json({ error: 'Could not send your inquiry. Please try again.' }, { status: 502 })
  }
  return Response.json({ ok: true })
}
