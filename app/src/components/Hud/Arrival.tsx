import { useEffect, useRef } from 'react'
import { SECTIONS, WORKS } from '../../data/works'
import { enterSite, returnToBridge } from '../../lib/flight'
import { useStore } from '../../lib/store'

/** Shown only after coming back from a live site: go in again, or return to the bridge. */
export function Arrival() {
  const phase = useStore((s) => s.phase)
  const idx = useStore((s) => s.idx)
  const first = useRef<HTMLButtonElement>(null)
  const shown = phase === 'arrived'
  useEffect(() => {
    if (!shown) return
    document.documentElement.classList.add('lock')
    first.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') back() }
    document.addEventListener('keydown', key)
    return () => { document.documentElement.classList.remove('lock'); document.removeEventListener('keydown', key) }
  }, [shown])
  const back = () => { returnToBridge(); requestAnimationFrame(() => document.getElementById('engage')?.focus({ preventScroll: true })) }
  if (!shown) return null
  const w = WORKS[idx], sec = SECTIONS[w.sec], live = !w.off
  return (
    <div className="arrival" role="dialog" aria-modal="true" aria-labelledby="arr-h">
      <div className="arrival__bg" style={w.img ? { backgroundImage: `url(${w.img})` } : undefined} aria-hidden="true" />
      <article className="arrival__card">
        <small>Back from · {sec.name} · {w.tag}</small>
        <h2 id="arr-h">{w.title}</h2>
        {w.img ? <img src={w.img} alt={`${w.title} preview`} decoding="async" /> : null}
        <p>{w.blurb}</p>
        <div className="card__row">
          <span className={'chip ' + w.st}>{w.st === 'live' ? 'Live' : 'In development'}</span>
          {live ? <button ref={first} type="button" className="btn btn--solid" onClick={enterSite}>Enter site again</button> : null}
          <button type="button" className="btn" onClick={back}>Return to bridge</button>
        </div>
      </article>
    </div>
  )
}
