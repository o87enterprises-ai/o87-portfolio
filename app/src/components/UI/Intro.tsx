import { engage } from '../../lib/museum'
import { scrollToId } from '../../lib/scroll'
import { useStore } from '../../lib/store'

/** Under the logo: the tagline, and a glowing line that invites a swipe up. */
export function Intro() {
  const started = useStore((s) => s.started)
  return (
    <>
      <p className={'tag' + (started ? ' gone' : '')} id="tag"><span>Endless Imagination,</span> <span>Infinite Possibilities.</span></p>
      <div className={'cue' + (started ? ' gone' : '')} id="cue" aria-hidden="true" onClick={engage}><i /></div>
      <button type="button" className="btn skip" hidden={started} onClick={() => scrollToId('projects')}>All projects ↓</button>
    </>
  )
}
