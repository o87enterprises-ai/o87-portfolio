import { returnToBridge } from '../../lib/flight'
import { getState } from '../../lib/store'
import { restartScene, scrollToId } from '../../lib/scroll'
import { stopTour, touring } from '../../lib/tour'

const LINKS: { label: string; short?: string; to: string }[] = [
  { label: 'Bridge', to: 'bridge' },
  { label: 'Technologies', short: 'Tech', to: 'technologies' },
  { label: 'Projects', to: 'projects' },
  { label: 'Contact', to: 'contact' },
]

/** Floating glass nav: 72px, pill-shaped, gradient hover. */
export function FloatingNav() {
  return (
    <header className="nav" role="banner">
      <nav className="nav__pill" aria-label="Main">
        <a className="nav__logo" href="./" aria-label="o87: restart the opening scene at the logo" onClick={(e) => { e.preventDefault(); if (touring()) stopTour(); if (getState().phase !== 'idle') returnToBridge(); restartScene() }}>
          <img src="assets/o87-neon.webp" alt="o87" width="76" height="43" />
        </a>
        <ul>
          {LINKS.map((l) => (
            <li key={l.to}>
              <a href={'#' + l.to} onClick={(e) => { e.preventDefault(); scrollToId(l.to) }}>
                {l.short ? <><span className="long">{l.label}</span><span className="short">{l.short}</span></> : <span>{l.label}</span>}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
