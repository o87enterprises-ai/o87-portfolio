import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { WORKS } from '../../data/works'
import { curIdx, goto, openWork } from '../../lib/museum'
import { useStore } from '../../lib/store'
import { OrbitItem } from './OrbitItem'
import { layoutRing } from './OrbitRing'

/** The circular gallery: the projects orbit on a glowing ring; picking one turns the room to it. */
export function CircularGallery() {
  const ui = useStore((s) => s.ui)
  const box = useRef<HTMLDivElement>(null)
  const nodes = useRef<(HTMLButtonElement | null)[]>([])
  useEffect(() => {
    let raf = 0
    const loop = (now: number) => {
      const b = box.current
      if (b && window.scrollY < window.innerHeight) layoutRing(b, nodes.current, now, parseFloat(getComputedStyle(b).getPropertyValue('--node')) || 120)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <motion.div
      className="ring" ref={box} aria-label="Projects" role="group"
      initial={{ opacity: 0, scale: 0.8 }} animate={ui ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
      transition={{ duration: 1.5, ease: 'easeOut' }} style={{ pointerEvents: ui ? 'auto' : 'none' }}
    >
      {WORKS.map((w, i) => (
        <OrbitItem key={w.n} work={w} ref={(el) => { nodes.current[i] = el }} onPick={() => (curIdx() === i ? openWork(i) : goto(i))} />
      ))}
    </motion.div>
  )
}
