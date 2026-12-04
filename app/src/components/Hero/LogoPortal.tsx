import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { LOGO_Z } from '../../config'
import { haloTexture } from '../../lib/textures'
import { rig } from '../../lib/museum'

/** The o87 logo, extruded from stacked alpha slices. You push straight through it into the rotunda. */
export function LogoPortal() {
  const [group, setGroup] = useState<THREE.Group | null>(null)
  const halo = useRef<THREE.Mesh | null>(null)

  useEffect(() => {
    let dead = false
    const made: { geo: THREE.BufferGeometry[]; mat: THREE.Material[]; tex: THREE.Texture[] } = { geo: [], mat: [], tex: [] }
    new THREE.TextureLoader().load('assets/o87-neon.webp', (t) => {
      if (dead) { t.dispose(); return }
      t.colorSpace = THREE.SRGBColorSpace
      const img = t.image as HTMLImageElement
      const asp = img.width / img.height, w = innerWidth / innerHeight < 0.8 ? 440 : 900, h = w / asp, L = 16, depth = 150
      const geo = new THREE.PlaneGeometry(w, h), grp = new THREE.Group()
      made.geo.push(geo); made.tex.push(t)
      for (let k = 0; k < L; k++) {
        const col = k === 0 ? new THREE.Color(0xffffff) : new THREE.Color(0x9a6cff).lerp(new THREE.Color(0x08142e), (k - 1) / (L - 2))
        const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide, color: col, fog: false })
        made.mat.push(m)
        const mesh = new THREE.Mesh(geo, m); mesh.position.z = (-k * depth) / L; grp.add(mesh)
      }
      grp.position.set(0, 235, LOGO_Z)
      const ht = haloTexture(), hg = new THREE.PlaneGeometry(w * 2, h * 2.6)
      const hm = new THREE.MeshBasicMaterial({ map: ht, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, opacity: 0.75 })
      made.geo.push(hg); made.mat.push(hm); made.tex.push(ht)
      const hmesh = new THREE.Mesh(hg, hm); hmesh.position.set(0, 235, LOGO_Z - depth - 12)
      const root = new THREE.Group(); root.add(grp); root.add(hmesh)
      halo.current = hmesh; rig.logo = root
      setGroup(root)
    })
    return () => { dead = true; rig.logo = null; made.geo.forEach((g) => g.dispose()); made.mat.forEach((m) => m.dispose()); made.tex.forEach((t) => t.dispose()) }
  }, [])

  useFrame(({ clock }) => {
    const h = halo.current; if (!h) return
    const now = clock.elapsedTime * 1000
    ;(h.material as THREE.MeshBasicMaterial).color.setHSL(0.55 + Math.sin(now / 2500) * 0.06, 1, 0.6)
    h.scale.setScalar(1 + Math.sin(now / 900) * 0.05)
  })
  return group ? <primitive object={group} /> : null
}
