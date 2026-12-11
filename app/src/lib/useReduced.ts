import { useEffect, useState } from 'react'
import { prefersReduced } from '../config'

/** Live prefers-reduced-motion. */
export function useReduced() {
  const [r, setR] = useState(prefersReduced)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setR(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return r
}
