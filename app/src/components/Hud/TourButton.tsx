import { SPEED_LEVELS, exitTour, setTourSpeed, skipTour, startTour, stopTour, useTourControls, useTouring } from '../../lib/tour'

/** Starts or stops the auto tour of the projects. While it runs: skip to the previous / next project, and « / » to slow it down or speed it up. */
export function TourButton() {
  const on = useTouring()
  const { ready, level } = useTourControls()
  return (
    <>
      <button type="button" className={'tourbtn' + (on ? ' tourbtn--on' : '')} onClick={() => (on ? stopTour() : void startTour())} aria-label={on ? 'Stop the auto tour' : 'Start an auto tour of the projects'}>
        {on ? '■ Stop' : '▶ Tour'}
      </button>
      {on ? <button type="button" className="tourx" onClick={exitTour} aria-label="Leave the tour and explore the site: the game and walk mode">✕</button> : null}
      {on ? (
        <div className="tourctl" role="group" aria-label="Tour controls">
          <button type="button" disabled={!ready} onClick={() => skipTour(-1)} aria-label="Previous project" title="Previous project (←)">‹ Prev</button>
          <i className="tourctl__sep" aria-hidden="true" />
          <button type="button" disabled={level === 0} onClick={() => setTourSpeed(-1)} aria-label="Slower" title="Slower">«</button>
          <span className="tourctl__v" aria-live="polite">{SPEED_LEVELS[level]}×</span>
          <button type="button" disabled={level === SPEED_LEVELS.length - 1} onClick={() => setTourSpeed(1)} aria-label="Faster" title="Faster">»</button>
          <i className="tourctl__sep" aria-hidden="true" />
          <button type="button" disabled={!ready} onClick={() => skipTour(1)} aria-label="Next project" title="Next project (→)">Next ›</button>
        </div>
      ) : null}
    </>
  )
}
