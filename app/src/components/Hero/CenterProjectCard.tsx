import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { SECTIONS, WORKS } from '../../data/works'
import { goto } from '../../lib/museum'
import { scrollTop } from '../../lib/scroll'
import { getState, useStore } from '../../lib/store'

export function viewInGallery(i: number) {
  scrollTop(() => { if (getState().phase === 'walk') goto(i) })
}

/** Details for the work you are facing: a 700×340 glass card that flips round whenever the work changes. */
export function CenterProjectCard() {
  const idx = useStore((s) => s.idx)
  const w = WORKS[idx], sec = SECTIONS[w.sec]
  const turns = useRef(0), first = useRef(true), [spin, setSpin] = useState(0)
  useEffect(() => { if (first.current) { first.current = false; return } turns.current += 1; setSpin(turns.current * 360) }, [idx])
  return (
    <section className="card-wrap" id="details" aria-label="Current project">
      <motion.article className="card" animate={{ rotateY: spin }} transition={{ duration: 0.8, ease: 'easeInOut' }} style={{ transformPerspective: 1400 }}>
        <div className="card__text" aria-live="polite">
          <small>{sec.name} · {w.tag}</small>
          <h2>{w.title}</h2>
          <p>{w.blurb}</p>
          <div className="card__row">
            <span className={'chip ' + w.st}>{w.st === 'live' ? 'Live' : 'In development'}</span>
            <a className="btn btn--solid" href={w.url} target="_blank" rel="noopener">Open site ↗</a>
            <button type="button" className="btn" onClick={() => viewInGallery(idx)}>View in gallery</button>
          </div>
        </div>
        {w.img ? <img className="card__img" src={w.img} alt={`${w.title} preview`} loading="lazy" decoding="async" /> : <div className="card__img card__img--pf" aria-hidden="true" />}
      </motion.article>
    </section>
  )
}
