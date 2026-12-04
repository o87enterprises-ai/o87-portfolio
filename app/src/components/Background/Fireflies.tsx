import { useMemo } from 'react'
import { SCALE, isMobile } from '../../config'
import { GlowPoints } from './GlowPoints'

/** 500 fireflies (manifest size 0.04–0.12 in scene units, scaled up to the room), colour #8DFFFF. Half on phones. */
export function Fireflies() {
  const spec = useMemo(() => ({
    count: isMobile() ? 250 : 500, colors: ['#8DFFFF'], size: [0.04 * SCALE * 0.9, 0.12 * SCALE * 0.9] as [number, number], alpha: [0.5, 1] as [number, number],
    drift: 55, rise: 5, twinkle: 0.9, seed: 4242, minR: 120,
  }), [])
  return <GlowPoints spec={spec} />
}
