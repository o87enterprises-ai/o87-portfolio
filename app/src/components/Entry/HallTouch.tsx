import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { N, STEP } from '../../data/works'
import { entry } from '../../lib/entry'
import { getState } from '../../lib/store'
import { BAY, hallRing } from '../Hall/Hall'
import { FLOOR_Y, SAUCER } from './world'

/**
 * Walk mode, inside the ship: the project on the wall in front of you is the one you can touch. It gets a pink frame;
 * click, tap it, or press F / Enter, and the camera pushes into it and the full lock-on and warp begins.
 */

const cz = SAUCER.cz
const SEE = 0.955, REACH = 120

/** The centre of bay i on the wall, wherever the ring has turned to. */
export function bayPoint(i: number, out = new THREE.Vector3()) {
  const a = Math.PI - i * STEP + hallRing.rot
  return out.set(BAY.r * Math.sin(a), FLOOR_Y + BAY.y, cz + BAY.r * Math.cos(a))
}

/** Whether the walker is up on the deck: from underneath, the wall is not there to touch. */
let aboard = false

/** Touch bay i. */
export function pressBay(i: number) {
  if (!aboard || entry.locking >= 0 || !entry.nav || entry.paused || getState().phase !== 'idle') return    // in the game a click is a shot, not a touch
  entry.locking = i
}

export function HallTouch() {
  const { camera } = useThree()
  const aim = useRef<THREE.Mesh>(null)
  const fwd = useMemo(() => new THREE.Vector3(), []), p = useMemo(() => new THREE.Vector3(), []), to = useMemo(() => new THREE.Vector3(), [])
  const geo = useMemo(() => {                                       // a frame round the bay
    const hw = BAY.w / 2 + 1.4, hh = BAY.h / 2 + 1.4, iw = BAY.w / 2 + 0.2, ih = BAY.h / 2 + 0.2
    const s = new THREE.Shape(), h = new THREE.Path()
    s.moveTo(-hw, -hh); s.lineTo(hw, -hh); s.lineTo(hw, hh); s.lineTo(-hw, hh); s.closePath()
    h.moveTo(-iw, -ih); h.lineTo(-iw, ih); h.lineTo(iw, ih); h.lineTo(iw, -ih); h.closePath(); s.holes.push(h)
    return new THREE.ShapeGeometry(s)
  }, [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5fd2').multiplyScalar(2.2), toneMapped: false, transparent: true, depthTest: false, side: THREE.DoubleSide }), [])

  useFrame(({ clock }) => {
    const m = aim.current
    aboard = camera.position.y > FLOOR_Y
    if (!m) return
    if (entry.locking >= 0) { entry.near = entry.locking }
    else if (!entry.nav || getState().phase === 'invasion') entry.near = -1
    else {
      camera.getWorldDirection(fwd)
      let best = -1, bd = SEE
      const inside = aboard && Math.hypot(camera.position.x, camera.position.z - cz) < 99
      if (inside) for (let i = 0; i < N; i++) {
        bayPoint(i, p); to.copy(p).sub(camera.position)
        const d = to.length(); if (d > REACH) continue
        const dot = fwd.dot(to.divideScalar(d))
        if (dot > bd) { bd = dot; best = i }
      }
      entry.near = best
    }
    const i = entry.near
    m.visible = i >= 0
    if (i >= 0) {
      bayPoint(i, p)
      const a = Math.PI - i * STEP + hallRing.rot
      m.position.set(p.x - Math.sin(a) * 1.3, p.y, p.z - Math.cos(a) * 1.3)
      m.rotation.y = a + Math.PI
      mat.opacity = 0.65 + Math.sin(clock.elapsedTime * 6) * 0.3
    }
  })
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (entry.nav && entry.near >= 0 && (e.key.toLowerCase() === 'f' || e.key === 'Enter')) pressBay(entry.near) }
    const click = () => { if (entry.nav && entry.near >= 0 && document.pointerLockElement) pressBay(entry.near) }
    window.addEventListener('keydown', key); window.addEventListener('click', click)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('click', click) }
  }, [])
  return <mesh ref={aim} geometry={geo} material={mat} visible={false} renderOrder={5} />
}

