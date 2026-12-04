import { forwardRef } from 'react'
import type { Work } from '../../data/works'

/** One glowing circular node. Glass circle, preview inside; lights up when it is the work in front. */
export const OrbitItem = forwardRef<HTMLButtonElement, { work: Work; onPick: () => void }>(function OrbitItem({ work, onPick }, ref) {
  return (
    <button ref={ref} type="button" className="orbit-item" onClick={onPick} aria-label={`${work.title} — ${work.tag}`} title={work.title}>
      {work.img ? <img src={work.img} alt="" loading="lazy" decoding="async" draggable={false} /> : <span className="orbit-item__mono">{work.title === 'Astrology API' ? '✦' : work.title.slice(0, 1)}</span>}
    </button>
  )
})
