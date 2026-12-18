import { useEffect, useRef, useState } from 'react'

const PRIM3_URL = (import.meta as any).env?.VITE_PRIM3_URL || 'https://optimo-prim3.o87enterprises.workers.dev'
// inquiries are emailed here by formsubmit.co (no backend); the first submission sends an activation link
const INQUIRY_URL = 'https://formsubmit.co/ajax/truegleai@proton.me'

export function Prim3Offer() {
  const [f, setF] = useState({
    name: '', phone: '', email: '', message: '', referral: '', _honey: '',
  })
  const [sent, setSent] = useState(false)
  const sec = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  // the form descends the first time the section scrolls into view; after that the visitor decides
  useEffect(() => {
    const el = sec.current
    if (!el || !('IntersectionObserver' in window)) { setOpen(true); return }
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setOpen(true); io.disconnect() } }, { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const res = await fetch(INQUIRY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...f, _subject: 'Free web marketplace inquiry' }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || String(d.success) !== 'true') throw new Error('Could not send your inquiry. Please try again.')
      setSent(true)
    } catch (err: any) {
      setErr(err.message)
    }
    setBusy(false)
  }

  return (
    <section ref={sec} className={'block offer' + (open ? ' offer--open' : '')} id="offer" aria-labelledby="offer-h">
      <header>
        <button type="button" className="offer__bar" aria-expanded={open} aria-controls="offer-body" onClick={() => setOpen((o) => !o)}>
          <span>
            <small>Free for you — right now</small>
            <h2 id="offer-h">Get Your Web Marketplace Built Free</h2>
          </span>
          <svg className="offer__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </header>

      <div className="offer__drop" id="offer-body"><div className="offer__wrap">
        <div className="offer__pitch">
          <p className="offer__lead">
            We design and host your web marketplace at no cost.<br />
            Upgrade to <strong>Optimo Prim3 Unlimited</strong> for{' '}
            <strong>$100 for 3 months</strong>. Downgrade anytime.
          </p>
          <ul className="offer__perks">
            <li><span aria-hidden="true">✦</span> Free web marketplace design</li>
            <li><span aria-hidden="true">✦</span> Free hosting included</li>
            <li><span aria-hidden="true">✦</span> Unlimited tier — $100 / 3 mo.</li>
            <li><span aria-hidden="true">✦</span> Cancel or downgrade any time</li>
          </ul>
        </div>

        {sent ? (
        <div className="offer__form glass" role="status">
          <h3>Inquiry sent</h3>
          <p>Thanks, we will reply by email. Want to get started now?</p>
          <a className="offer__submit" style={{ textAlign: 'center', textDecoration: 'none' }} href={`${PRIM3_URL}/login?signup=true`}>
            Sign up: free trial or free tier →
          </a>
        </div>
        ) : (
        <form className="offer__form glass" onSubmit={submit}>
          <h3>Tell us about your marketplace</h3>
          {err && <p className="offer__err" role="alert">{err}</p>}

          <label className="offer__field">
            <span>Full Name</span>
            <input
              required
              autoComplete="name"
              placeholder="Jane Smith"
              value={f.name}
              onChange={(e) => set('name', e.target.value)}
            />
          </label>

          <label className="offer__field">
            <span>Phone</span>
            <input
              type="tel"
              required
              autoComplete="tel"
              placeholder="(503) 555-0100"
              value={f.phone}
              onChange={(e) => set('phone', e.target.value)}
            />
          </label>

          <label className="offer__field">
            <span>Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={f.email}
              onChange={(e) => set('email', e.target.value)}
            />
          </label>

          <label className="offer__field">
            <span>What would you like to sell or build?</span>
            <input
              required
              placeholder="A marketplace for…"
              value={f.message}
              onChange={(e) => set('message', e.target.value)}
            />
          </label>

          <label className="offer__field">
            <span>How did you hear about us?</span>
            <input
              placeholder="Friend, Instagram, Google…"
              value={f.referral}
              onChange={(e) => set('referral', e.target.value)}
            />
          </label>

          <input name="_honey" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ display: 'none' }}
            value={f._honey} onChange={(e) => set('_honey', e.target.value)} />

          <button type="submit" className="offer__submit" disabled={busy}>
            {busy ? 'Sending…' : 'Send inquiry →'}
          </button>
          <p className="offer__fine">We only use your details to reply to your inquiry.</p>
        </form>
        )}
      </div></div>
    </section>
  )
}
