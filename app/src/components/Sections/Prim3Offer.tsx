import { useEffect, useRef, useState } from 'react'

const PRIM3_URL = (import.meta as any).env?.VITE_PRIM3_URL || 'https://app.optimo.build'
const PROMO_CODE = (import.meta as any).env?.VITE_PRIM3_PROMO || 'PRIM3FREE'

export function Prim3Offer() {
  const [f, setF] = useState({
    name: '', phone: '', email: '', password: '',
    referral: '', promo: PROMO_CODE,
  })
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
      const res = await fetch(`${PRIM3_URL}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
        credentials: 'include',
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || 'Sign-up failed — please try again.')
      window.location.href = `${PRIM3_URL}/dashboard`
    } catch (err: any) {
      setErr(err.message)
      setBusy(false)
    }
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

        <form className="offer__form glass" onSubmit={submit} noValidate>
          <h3>Start your free trial</h3>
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
            <span>Create Password</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="8 or more characters"
              value={f.password}
              onChange={(e) => set('password', e.target.value)}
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

          <label className="offer__field">
            <span>Promo Code</span>
            <input
              value={f.promo}
              onChange={(e) => set('promo', e.target.value)}
            />
          </label>

          <button type="submit" className="offer__submit" disabled={busy}>
            {busy ? 'Creating your account…' : 'Claim free trial →'}
          </button>
          <p className="offer__fine">
            By signing up you agree to our Terms of Service.<br />
            Credit card required after trial. Cancel anytime.
          </p>
        </form>
      </div></div>
    </section>
  )
}
