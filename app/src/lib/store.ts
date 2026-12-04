import { useSyncExternalStore } from 'react'

export type Phase = 'intro' | 'enter' | 'walk' | 'zoom' | 'inside' | 'leave'
export type State = {
  phase: Phase
  idx: number        // painting facing you
  cur: number        // painting you are inside (-1 = none)
  ui: boolean        // gallery chrome visible
  started: boolean   // visitor has pushed through the logo
  hint: boolean
  webgl: boolean
}

let s: State = { phase: 'intro', idx: 0, cur: -1, ui: false, started: false, hint: false, webgl: true }
const subs = new Set<() => void>()
export const getState = () => s
export function setState(p: Partial<State>) {
  let changed = false
  for (const k in p) if ((s as never)[k] !== (p as never)[k]) { changed = true; break }
  if (!changed) return
  s = { ...s, ...p }
  subs.forEach((f) => f())
}
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** Select a primitive from the store. */
export function useStore<T extends string | number | boolean>(sel: (s: State) => T): T {
  return useSyncExternalStore(sub, () => sel(s), () => sel(s))
}
