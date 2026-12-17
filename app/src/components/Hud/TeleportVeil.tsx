import { tp } from '../../lib/teleport'

/** Full-screen flash used by the teleport cuts; invisible until lib/teleport fades it. */
export function TeleportVeil() {
  return <div className="tpveil" aria-hidden="true" ref={(el) => { tp.el = el }} />
}
