import { useSyncExternalStore } from 'react'

/** idle: cycling targets · plotting: missile-lock sequence · warping: wormhole jump · inside: the live site · arrived: the card shown after coming back from it */
export type Phase = 'idle' | 'plotting' | 'warping' | 'inside' | 'arrived' | 'invasion'
export type State = { phase: Phase; idx: number; touched: boolean }

let s: State = { phase: 'idle', idx: 0, touched: false }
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
export function useStore<T extends string | number | boolean>(sel: (s: State) => T): T {
  return useSyncExternalStore(sub, () => sel(s), () => sel(s))
}

