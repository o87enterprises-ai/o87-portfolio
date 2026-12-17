import { tp } from '../../lib/teleport'

/** The teleport cuts: a tractor beam of light that comes down over the scene, and a full-screen flash. Both are invisible until lib/flight drives them. */
export function TeleportVeil() {
  return (
    <>
      <div className="beam" aria-hidden="true" ref={(el) => { tp.beam = el }}>
        <i className="beam__cone" /><i className="beam__core" /><i className="beam__pool" /><i className="beam__sparks" />
      </div>
      <div className="tpveil" aria-hidden="true" ref={(el) => { tp.el = el }} />
    </>
  )
}
