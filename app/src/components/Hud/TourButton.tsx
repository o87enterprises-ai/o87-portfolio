import { startTour, stopTour, useTouring } from '../../lib/tour'

/** Starts or stops the auto tour of the projects. */
export function TourButton() {
  const on = useTouring()
  return (
    <button type="button" className={'tourbtn' + (on ? ' tourbtn--on' : '')} onClick={() => (on ? stopTour() : void startTour())} aria-label={on ? 'Stop the auto tour' : 'Start an auto tour of the projects'}>
      {on ? '■ Stop tour' : '▶ Auto tour'}
    </button>
  )
}
