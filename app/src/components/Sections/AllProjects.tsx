import { useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { SECTIONS, WORKS, type Work } from '../../data/works'
import { Viewer } from '../Viewer'

/** Every project as a plain list, directly under the hero: usable without touring the 3D room. */
export function AllProjects() {
  const [open, setOpen] = useState<Work | null>(null)
  const [close] = useState(() => () => setOpen(null))
  const visit = (e: MouseEvent, w: Work) => {
    // sites that refuse framing, and ctrl/cmd-clicks, keep the normal new tab
    if (w.embed === false || w.off || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault(); setOpen(w)
  }
  return (
    <section className="block" id="projects" aria-labelledby="proj-h">
      <header><small>The full star chart, as a list</small><h2 id="proj-h">All Projects</h2></header>
      {SECTIONS.map((s, k) => (
        <div key={s.name}>
          <h3 className="group">{s.name}</h3>
          <ul className="grid grid--proj">
            {WORKS.filter((w) => w.sec === k).map((w) => (
              <li key={w.n} className="glass proj">
                {w.img ? <img src={w.img} alt={`${w.title} preview`} loading="lazy" decoding="async" /> : <div className="proj__pf" aria-hidden="true" />}
                <div className="proj__body">
                  <small>{w.tag}</small>
                  <h3>{w.title}</h3>
                  <p>{w.blurb}</p>
                  <div className="card__row">
                    <span className={'chip ' + w.st}>{w.st === 'live' ? 'Live' : 'In development'}</span>
                    <a className="btn btn--solid" href={w.url} target="_blank" rel="noopener" onClick={(e) => visit(e, w)}>Visit ↗</a>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {open && createPortal(<Viewer w={open} close={close} />, document.body)}
    </section>
  )
}
