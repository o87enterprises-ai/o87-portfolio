import { FEATURED } from '../../data/tech'
import { WORKS } from '../../data/works'
import { viewInGallery } from '../Hero/CenterProjectCard'

export function FeaturedProjects() {
  const items = FEATURED.map((t) => WORKS.findIndex((w) => w.title === t)).filter((i) => i >= 0)
  return (
    <section className="block" id="projects" aria-labelledby="proj-h">
      <header><small>Selected work</small><h2 id="proj-h">Featured Projects</h2></header>
      <ul className="grid grid--proj">
        {items.map((i) => {
          const w = WORKS[i]
          return (
            <li key={w.n} className="glass proj">
              {w.img ? <img src={w.img} alt={`${w.title} preview`} loading="lazy" decoding="async" /> : <div className="proj__pf" aria-hidden="true" />}
              <div className="proj__body">
                <small>{w.tag}</small>
                <h3>{w.title}</h3>
                <p>{w.blurb}</p>
                <div className="card__row">
                  <button type="button" className="btn" onClick={() => viewInGallery(i)}>View in gallery</button>
                  <a className="btn btn--solid" href={w.url} target="_blank" rel="noopener">Visit ↗</a>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
