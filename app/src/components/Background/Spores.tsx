import { useMemo } from 'react'
import { isMobile } from '../../config'
import { GlowPoints } from './GlowPoints'

/** 1200 drifting glow spores (manifest), half that on phones. Opacity 0.1–0.9, slow upward velocity. */
export function Spores() {
  const spec = useMemo(() => ({
    count: isMobile() ? 600 : 1200, colors: ['#7fe9ff', '#7aa8ff', '#f4ff7a'], size: [7, 16] as [number, number], alpha: [0.1, 0.9] as [number, number],
    drift: 18, rise: 14, twinkle: 0.35, seed: 99,
  }), [])
  return <GlowPoints spec={spec} />
}
