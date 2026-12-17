import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { WORKS } from '../../data/works'
import { entry } from '../../lib/entry'
import { LOGO_Z, terrain } from './world'

/**
 * Walk mode: one glowing project card per project, standing in the desert in front of the logo like the cards on the
 * ship's display. Walk up close and touch one: the camera pushes into it and the full lock-on and warp begins from there.
 */

const SHOW = WORKS.map((w, i) => ({ w, i })).filter(({ w }) => !w.off)
const W = 22, H = 13.5, FLOAT = 15, NEAR = 30, SEE = 0.55

/** Where card i floats: two arcs round the middle of the desert, in front of the logo. */
export function cardSpot(i: number) {
  const k = SHOW.findIndex((s) => s.i === i), inner = k % 2 === 0, row = Math.floor(k / 2), per = Math.ceil(SHOW.length / 2)
  const a = (-72 + (144 * (row + (inner ? 0 : 0.5))) / Math.max(1, per - (inner ? 1 : 0))) * (Math.PI / 180)
  const r = inner ? 72 : 118, cz = LOGO_Z + 62
  const x = Math.sin(a) * r, z = cz + Math.cos(a) * r
  return new THREE.Vector3(x, terrain(x, z) + FLOAT + H / 2, z)
}

function face(title: string, status: string, near: boolean) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 312
  const g = c.getContext('2d')!
  const bg = g.createLinearGradient(0, 0, 0, 312); bg.addColorStop(0, '#0a1230'); bg.addColorStop(1, '#14082e')
  g.fillStyle = bg; g.fillRect(0, 0, 512, 312)
  g.fillStyle = 'rgba(108,247,255,0.06)'; for (let y = 0; y < 312; y += 6) g.fillRect(0, y, 512, 2)
  g.lineWidth = near ? 14 : 8; g.strokeStyle = near ? '#ff6bd6' : '#6cf7ff'; g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, 512 - g.lineWidth, 312 - g.lineWidth)
  g.fillStyle = '#6cf7ff'; g.font = '700 26px monospace'; g.textAlign = 'left'; g.fillText('TGT  ' + status, 30, 56)
  g.fillStyle = '#ffffff'; g.textAlign = 'center'
  let px = 66; g.font = `700 ${px}px monospace`
  while (g.measureText(title).width > 452 && px > 24) { px -= 4; g.font = `700 ${px}px monospace` }
  g.fillText(title, 256, 170)
  g.font = '700 30px monospace'; g.fillStyle = near ? '#ff6bd6' : '#7a86b8'
  g.fillText(near ? '▶ TOUCH · LOCK & JUMP' : 'COME CLOSER', 256, 262)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

function Card({ i, lit }: { i: number; lit: React.MutableRefObject<number> }) {
  const w = WORKS[i], pos = useMemo(() => cardSpot(i), [i])
  const grp = useRef<THREE.Group>(null), mat = useRef<THREE.MeshBasicMaterial>(null), halo = useRef<THREE.MeshBasicMaterial>(null)
  const maps = useMemo(() => {
    const status = w.offer ? 'FREE OFFER' : w.embed === false ? 'EXTERNAL' : 'LIVE'
    return [face(w.title, status, false), face(w.title, status, true)]
  }, [w])
  const shown = useRef(-1)
  const { camera } = useThree()
  useFrame(({ clock }) => {
    const g = grp.current
    if (!g) return
    const t = clock.elapsedTime
    g.position.set(pos.x, pos.y + Math.sin(t * 0.9 + i) * 0.7, pos.z)
    g.rotation.y = Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z)
    const on = lit.current === i ? 1 : 0
    if (shown.current !== on && mat.current) { mat.current.map = maps[on]; mat.current.needsUpdate = true; shown.current = on }
    if (halo.current) halo.current.opacity = (on ? 0.55 : 0.18) + Math.sin(t * 3 + i) * 0.06
  })
  return (
    <group ref={grp} position={pos}>
      <mesh renderOrder={2} onClick={(e) => { e.stopPropagation(); if (entry.nav && Math.hypot(camera.position.x - pos.x, camera.position.z - pos.z) < NEAR + 14) pressCard(i) }}>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial ref={mat} map={maps[0]} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, -0.2]} scale={[1.14, 1.2, 1]}>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial ref={halo} color="#6cf7ff" transparent opacity={0.18} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {/* the brick post it hovers over */}
      <mesh position={[0, -(H / 2 + FLOAT / 2) + 0.4, 0]}>
        <boxGeometry args={[3, FLOAT, 3]} />
        <meshStandardMaterial color="#3a2f78" roughness={0.6} />
      </mesh>
    </group>
  )
}

/** Touch a card: the camera glides into it (see the Rig), then the page runs the warp. */
function pressCard(i: number) {
  if (entry.locking >= 0 || !entry.nav) return
  entry.locking = i
}

export function ProjectCards() {
  const lit = useRef(-1)
  const { camera } = useThree()
  const fwd = useMemo(() => new THREE.Vector3(), []), to = useMemo(() => new THREE.Vector3(), [])
  const spots = useMemo(() => SHOW.map(({ i }) => cardSpot(i)), [])
  // the card in front of you, close enough to touch, is the lit one; click or F / Enter touches it (with the mouse captured the centre of the view is what you touch)
  useFrame(() => {
    if (!entry.nav || entry.locking >= 0) { lit.current = entry.locking; entry.near = entry.locking; return }
    camera.getWorldDirection(fwd)
    let best = -1, bd = 1e9
    spots.forEach((p, k) => {
      to.set(p.x - camera.position.x, 0, p.z - camera.position.z)
      const d = to.length(); to.normalize()
      const f = new THREE.Vector3(fwd.x, 0, fwd.z).normalize()
      if (d < NEAR && f.dot(to) > SEE && d < bd) { bd = d; best = SHOW[k].i }
    })
    lit.current = best; entry.near = best
  })
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (entry.nav && entry.near >= 0 && (e.key.toLowerCase() === 'f' || e.key === 'Enter')) pressCard(entry.near) }
    const click = () => { if (entry.nav && entry.near >= 0 && document.pointerLockElement) pressCard(entry.near) }
    window.addEventListener('keydown', key); window.addEventListener('click', click)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('click', click) }
  }, [])
  return <>{SHOW.map(({ i }) => <Card key={i} i={i} lit={lit} />)}</>
}
