import { TECHNOLOGIES } from '../../data/tech'

export function FeaturedTechnologies() {
  return (
    <section className="block" id="technologies" aria-labelledby="tech-h">
      <header><small>What we build with</small><h2 id="tech-h">Featured Technologies</h2></header>
      <ul className="grid grid--tech">
        {TECHNOLOGIES.map((t) => (
          <li key={t.k} className="glass tile">
            <small>{t.k}</small>
            <h3>{t.t}</h3>
            <p>{t.d}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
