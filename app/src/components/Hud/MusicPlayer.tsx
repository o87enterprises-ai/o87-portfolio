import { useEffect, useRef, useState } from 'react'

const LIST = 'https://soundcloud.com/duck-e-duck-921852938/sets/duck-e-duck-side-a-once-you-go'
const SRC = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(LIST) +
  '&color=%234dff9d&auto_play=true&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false'

type SCWidget = { play(): void; pause(): void; bind(e: string, f: () => void): void }
declare global { interface Window { SC?: { Widget: ((el: HTMLIFrameElement) => SCWidget) & { Events: Record<string, string> } } } }

function loadApi(): Promise<void> {
  return new Promise((ok) => {
    if (window.SC) return ok()
    const s = document.createElement('script'); s.src = 'https://w.soundcloud.com/player/api.js'; s.async = true
    s.onload = () => ok(); s.onerror = () => ok()
    document.head.appendChild(s)
  })
}

/** The o87 playlist: starts on the visitor's first tap, key press or click (browsers do not allow sound before that), and can be folded away. */
export function MusicPlayer() {
  const frame = useRef<HTMLIFrameElement>(null)
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState(false)

  useEffect(() => {
    let w: SCWidget | null = null, wanted = false, dead = false
    const start = () => { wanted = true; w?.play(); drop() }
    const evs = ['pointerdown', 'touchend', 'keydown', 'click'] as const
    const drop = () => evs.forEach((e) => window.removeEventListener(e, start, true))
    evs.forEach((e) => window.addEventListener(e, start, true))
    loadApi().then(() => {
      if (dead || !window.SC || !frame.current) return
      w = window.SC.Widget(frame.current)
      const E = window.SC.Widget.Events
      w.bind(E.READY, () => { if (wanted) w?.play() })
      w.bind(E.PLAY, () => setOn(true)); w.bind(E.PAUSE, () => setOn(false))
    })
    return () => { dead = true; drop() }
  }, [])

  return (
    <div className={'music' + (open ? ' music--open' : '') + (on ? ' music--on' : '')}>
      <button type="button" className="music__btn" aria-label={open ? 'Hide music player' : 'Show music player'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span aria-hidden="true">♪</span>
      </button>
      <iframe ref={frame} className="music__frame" title="Duck E. Duck, Side A: Once You Go Quack... EP, on SoundCloud" src={SRC} allow="autoplay" loading="eager" tabIndex={open ? 0 : -1} />
    </div>
  )
}
