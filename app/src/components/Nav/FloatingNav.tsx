import { resetIntro } from '../../lib/museum'
import { scrollToId, scrollTop } from '../../lib/scroll'

const LINKS: { label: string; short?: string; to: string }[] = [
  { label: 'Gallery', to: 'top' },
  { label: 'Technologies', short: 'Tech', to: 'technologies' },
  { label: 'Projects', to: 'projects' },
  { label: 'Contact', to: 'contact' },
]

/** Floating glass nav: 72px, pill-shaped, gradient hover. */
export function FloatingNav() {
  return (
    <header className="nav" role="banner">
      <nav className="nav__pill" aria-label="Main">
        <a className="nav__logo" href="./" aria-label="o87, back to the start" onClick={(e) => { e.preventDefault(); scrollTop(resetIntro) }}>
          <img src="assets/o87-neon.webp" alt="o87" width="76" height="43" />
        </a>
        <ul>
          {LINKS.map((l) => (
            <li key={l.to}>
              <a href={'#' + l.to} onClick={(e) => { e.preventDefault(); if (l.to === 'top') scrollTop(); else scrollToId(l.to) }}>
                {l.short ? <><span className="long">{l.label}</span><span className="short">{l.short}</span></> : <span>{l.label}</span>}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
