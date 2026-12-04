/* Gallery configuration. World units are CSS px (1 unit = 1px) so the live iframes line up exactly. */
export const TAU = Math.PI * 2

// circular gallery (manifest values; "radius 7" is the ring's size in manifest scene units)
export const RADIUS = 7
export const ITEM_COUNT = 8            // nodes visible around the orbit ring at once
export const ORBIT_SPEED = 0.15        // drift of the nodes round the ring (rad/s) when idle
export const ACTIVE_SCALE = 1.25

// the rotunda
export const R = 1500                  // wall radius
export const HH = 700                  // wall height
export const PW = 512                  // painting width
export const PH = 288                  // painting height
export const PY = 290                  // painting centre height
export const IW = 1280                 // iframe layout size on the wall (scaled down to PW x PH)
export const IH = 720
export const EYE = 170
export const FOV = 60
export const START_Z = 1100            // intro: start near the wall...
export const LOGO_Z = 300              // ...and push straight through the logo
export const LOAD_N = 3                // keep sites within this many paintings live
export const MAX_LIVE = 7

// the manifest's room is ~7 units across; ours is 1500px. Convert manifest sizes/speeds.
export const SCALE = R / 7

export const isCoarse = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
export const isMobile = () => typeof window !== 'undefined' && (isCoarse() || window.innerWidth < 700)
export const prefersReduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const COLORS = {
  background: '#02060d',
  cyan: '#6cf7ff',
  electric: '#00d4ff',
  river: '#00aaff',
  deepBlue: '#021322',
  forest: '#03111d',
  accent: '#81ffff',
}
