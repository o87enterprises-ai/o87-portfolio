import { useEffect, useRef, useState } from 'react'

const LIST = 'https://soundcloud.com/duck-e-duck-921852938/sets/duck-e-duck-side-a-once-you-go'
const SRC = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(LIST) +
  '&color=%234dff9d&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false'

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

/** The o87 playlist: starts muted (not playing) until the visitor taps the speaker or plays it, and can be folded away. */
export function MusicPlayer() {
  const frame = useRef<HTMLIFrameElement>(null)
  const widget = useRef<SCWidget | null>(null)
  const wanted = useRef(false)
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState(false)

  useEffect(() => {
    let dead = false
    loadApi().then(() => {
      if (dead || !window.SC || !frame.current) return
      const w = widget.current = window.SC.Widget(frame.current)
      const E = window.SC.Widget.Events
      w.bind(E.READY, () => { if (wanted.current) w.play() })
      w.bind(E.PLAY, () => setOn(true)); w.bind(E.PAUSE, () => setOn(false))
    })
    return () => { dead = true }
  }, [])

  const toggle = () => {
    wanted.current = !on
    if (on) widget.current?.pause()
    else widget.current?.play()
  }

  return (
    <div className={'music' + (open ? ' music--open' : '') + (on ? ' music--on' : '')}>
      <div className="music__row">
        <button type="button" className="music__btn" aria-label={open ? 'Hide music player' : 'Show music player'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span aria-hidden="true">♪</span>
        </button>
        <button type="button" className="music__btn" aria-label={on ? 'Mute music' : 'Unmute music'} onClick={toggle}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 9h4l5-4v14l-5-4H4z" />
            <path d={on ? 'M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12' : 'M16 9l6 6M22 9l-6 6'} />
          </svg>
        </button>
      </div>
      <iframe ref={frame} className="music__frame" title="Duck E. Duck, Side A: Once You Go Quack... EP, on SoundCloud" src={SRC} allow="autoplay" loading="eager" tabIndex={open ? 0 : -1} />
    </div>
  )
}
