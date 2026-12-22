/** Viewport configuration + device checks. */
export const FOV = 62
export const WARP_FOV = 48          // extra field of view at full warp
/** Stretches the lock-on and the jump (1 = normal). The auto tour slows them for a cinematic push-in. */
export const pace = { k: 1 }
export const PLOT_MS = 2000        // lock-on: the other viewports vanish, the walls open
export const WARP_MS = 2300        // wormhole jump
export const AUTO_MS = 7000         // idle auto-cycle of targets

export const isCoarse = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
export const isMobile = () => typeof window !== 'undefined' && (isCoarse() || window.innerWidth < 760)
export const isModest = () => {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  return (n.deviceMemory ?? 8) <= 4 || (n.hardwareConcurrency || 8) <= 4 || !!n.connection?.saveData
}
export const prefersReduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const COLORS = { background: '#02050b', cyan: '#6cf7ff', electric: '#00d4ff', violet: '#8a6bff', lock: '#ff6bd6' }
