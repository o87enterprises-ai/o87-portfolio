import { SPEED_LEVELS, exitTour, exploreSite, resumeTour, setTourSpeed, skipTour, startTour, stopTour, useTourControls, useTouring } from '../../lib/tour'
import { useStore } from '../../lib/store'
import { FullScreenButton } from '../../lib/fullscreen'

/** Starts or stops the auto tour of the projects. While it runs: skip to the previous / next project, « / » to slow it down or speed it up,
 *  and Explore to take over the open site (then Back to tour carries on from the bridge). */
export function TourButton() {
  const on = useTouring()
  const { ready, level, exploring } = useTourControls()
  const inside = useStore((s) => s.phase === 'inside')
  const viewerOpen = useStore((s) => s.phase === 'inside' || s.phase === 'arrived')
  return (
    <>
      <button type="button" className={'tourbtn' + (on ? ' tourbtn--on' : '')} onClick={() => (on ? stopTour() : void startTour())} aria-label={on ? 'Stop the auto tour' : 'Start an auto tour of the projects'}>
        {on ? '■ Stop' : '▶ Tour'}
      </button>
      {on ? <button type="button" className="tourx" onClick={exitTour} aria-label="Leave the tour and explore the site: the game and walk mode">✕</button> : null}
      {on && !viewerOpen ? <FullScreenButton /> : null}
      {on ? (
        <div className="tourctl" role="group" aria-label="Tour controls">
          <button type="button" disabled={!ready} onClick={() => skipTour(-1)} aria-label="Previous project" title="Previous project (←)">‹ Prev</button>
          <i className="tourctl__sep" aria-hidden="true" />
          {exploring ? (
            <button type="button" className="tourctl__back" onClick={resumeTour} aria-label="Back to the tour" title="Back to the tour (Esc)">Back to tour ›</button>
          ) : (
            <>
              <button type="button" disabled={level === 0} onClick={() => setTourSpeed(-1)} aria-label="Slower" title="Slower">«</button>
              <span className="tourctl__v" aria-live="polite">{SPEED_LEVELS[level]}×</span>
              <button type="button" disabled={level === SPEED_LEVELS.length - 1} onClick={() => setTourSpeed(1)} aria-label="Faster" title="Faster">»</button>
              <i className="tourctl__sep" aria-hidden="true" />
              <button type="button" disabled={!ready || !inside} onClick={exploreSite} aria-label="Explore this site yourself" title="Explore this site yourself">Explore</button>
            </>
          )}
          <i className="tourctl__sep" aria-hidden="true" />
          <button type="button" disabled={!ready} onClick={() => skipTour(1)} aria-label="Next project" title="Next project (→)">Next ›</button>
        </div>
      ) : null}
    </>
  )
}
