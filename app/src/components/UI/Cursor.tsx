import { useEffect, useRef } from 'react'
import { nav } from '../../lib/museum'

export function Cursor() {
  const dot = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0, rx = 0, ry = 0
    const loop = () => {
      const m = nav.mouse
      if (dot.current) dot.current.style.transform = `translate(${m.px}px,${m.py}px) translate(-50%,-50%)`
      rx += (m.px - rx) * 0.18; ry += (m.py - ry) * 0.18
      if (ring.current) ring.current.style.transform = `translate(${rx}px,${ry}px) translate(-50%,-50%)`
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <><div id="cursor" ref={dot} aria-hidden="true" /><div id="cursor-ring" ref={ring} aria-hidden="true" /></>
}
