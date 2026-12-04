import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import { IH, IW, PH, PW, PY, R } from '../../config'
import { SECTIONS, WORKS } from '../../data/works'
import { type Art, arts, cssScene, holes, nav, phi } from '../../lib/museum'

const basic = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial(o)

/** Every work: a glowing frame, an invisible "hole" in the wall, and the live site (CSS3D iframe) behind it. */
export function Paintings() {
  const built = useMemo(() => {
    const root = new THREE.Group()
    const frameMats: THREE.MeshBasicMaterial[] = []
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide, fog: false })
    const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [holeMat]
    const list: Art[] = [], hl: THREE.Mesh[] = []
    WORKS.forEach((w, i) => {
      const a = phi(i), ry = -a, sx = Math.sin(a), cz = -Math.cos(a)
      const fm = basic({ color: 0x7df9ff }); frameMats.push(fm); mats.push(fm)
      const g = new THREE.Group(); g.position.set(sx * (R - 40), PY, cz * (R - 40)); g.rotation.y = ry
      const T = 12, D = 14
      ;([[PW + 2 * T, T, 0, PH / 2 + T / 2], [PW + 2 * T, T, 0, -PH / 2 - T / 2], [T, PH, PW / 2 + T / 2, 0], [T, PH, -PW / 2 - T / 2, 0]] as number[][]).forEach((p) => {
        const geo = new THREE.BoxGeometry(p[0], p[1], D); geos.push(geo)
        const b = new THREE.Mesh(geo, fm); b.position.set(p[2], p[3], 0); g.add(b)
      })
      const bg = new THREE.PlaneGeometry(PW + 2 * T, PH + 2 * T), bm = basic({ color: 0x02000a }); geos.push(bg); mats.push(bm)
      const back = new THREE.Mesh(bg, bm); back.position.z = -D / 2 + 1; g.add(back)
      root.add(g)

      const hg = new THREE.PlaneGeometry(PW, PH); geos.push(hg)
      const hm = holeMat.clone(); mats.push(hm)
      const hole = new THREE.Mesh(hg, hm)
      hole.position.set(sx * (R - 36), PY, cz * (R - 36)); hole.rotation.y = ry; hole.userData.i = i
      root.add(hole); hl.push(hole)

      const el = document.createElement('div'); el.className = 'art'; el.style.width = IW + 'px'; el.style.height = IH + 'px'
      if (w.img) { const im = document.createElement('img'); im.className = 'poster'; im.alt = ''; im.src = w.img; im.decoding = 'async'; el.appendChild(im) }
      else { const pf = document.createElement('div'); pf.className = 'pf'; el.appendChild(pf) }
      const obj = new CSS3DObject(el)
      obj.position.copy(hole.position); obj.rotation.y = ry; obj.scale.setScalar(PW / IW)
      list.push({ i, el, obj, hole, frame: g, iframe: null, fill: 0, fillT: 0, sx: 1, sy: 1, dist: 0 })
    })
    return { root, frameMats, list, hl, geos, mats }
  }, [])

  useEffect(() => {
    arts.length = 0; holes.length = 0
    arts.push(...built.list); holes.push(...built.hl)
    built.list.forEach((a) => cssScene.add(a.obj))
    return () => {
      built.list.forEach((a) => { cssScene.remove(a.obj); a.iframe?.remove(); a.el.remove() })
      arts.length = 0; holes.length = 0
      built.geos.forEach((g) => g.dispose()); built.mats.forEach((m) => m.dispose())
    }
  }, [built])

  useFrame(({ clock }) => {
    const now = clock.elapsedTime * 1000
    built.frameMats.forEach((m, i) => m.color.setHSL(SECTIONS[WORKS[i].sec].hue + Math.sin(now / 3200 + i * 0.7) * 0.03, 1, nav.hover === i ? 0.88 : 0.62))
  })
  return <primitive object={built.root} />
}
