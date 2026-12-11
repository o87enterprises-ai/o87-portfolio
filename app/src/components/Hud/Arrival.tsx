import { useEffect, useRef, useState } from 'react'
import { SECTIONS, WORKS } from '../../data/works'
import { returnToBridge } from '../../lib/flight'
import { useStore } from '../../lib/store'
import { Viewer } from '../Viewer'

/** The project, revealed on the far side of the jump. */
export function Arrival() {
  const phase = useStore((s) => s.phase)
  const idx = useStore((s) => s.idx)
  const [open, setOpen] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  const shown = phase === 'arrived'
  useEffect(() => {
    if (!shown) return
    document.documentElement.classList.add('lock')
    first.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !open) back() }
    document.addEventListener('keydown', key)
    return () => { document.documentElement.classList.remove('lock'); document.removeEventListener('keydown', key) }
  }, [shown, open])
  const back = () => { setOpen(false); returnToBridge(); requestAnimationFrame(() => document.getElementById('engage')?.focus({ preventScroll: true })) }
  if (!shown) return null
  const w = WORKS[idx], sec = SECTIONS[w.sec], frameable = w.embed !== false && !w.off
  return (
    <div className="arrival" role="dialog" aria-modal="true" aria-labelledby="arr-h">
      <div className="arrival__bg" style={w.img ? { backgroundImage: `url(${w.img})` } : undefined} aria-hidden="true" />
      <div className="arrival__flash" aria-hidden="true" />
      <article className="arrival__card">
        <small>Arrived · {sec.name} · {w.tag}</small>
        <h2 id="arr-h">{w.title}</h2>
        {w.img ? <img src={w.img} alt={`${w.title} preview`} decoding="async" /> : null}
        <p>{w.blurb}</p>
        <div className="card__row">
          <span className={'chip ' + w.st}>{w.st === 'live' ? 'Live' : 'In development'}</span>
          {frameable
            ? <button ref={first} type="button" className="btn btn--solid" onClick={() => setOpen(true)}>Enter site</button>
            : <a className="btn btn--solid" href={w.url} target="_blank" rel="noopener">Open site ↗</a>}
          {frameable ? <a className="btn" href={w.url} target="_blank" rel="noopener">New tab ↗</a> : null}
          <button type="button" className="btn" onClick={back}>Return to bridge</button>
        </div>
      </article>
      {open ? <Viewer w={w} close={() => setOpen(false)} /> : null}
    </div>
  )
}
