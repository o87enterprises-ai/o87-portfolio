import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

/* "Imagine the possibilities", hovering in front of the logo in little bricks, on the camera's way in. */

/** 5 x 7 brick letters, one number per row, the left column in the highest bit. */
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], G: [14, 17, 16, 23, 17, 17, 14],
  H: [17, 17, 17, 31, 17, 17, 17], I: [31, 4, 4, 4, 4, 4, 31], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
}
const LINES: [string, string][] = [['IMAGINE THE', '#35e6d3'], ['POSSIBILITIES', '#b06cff']]
const S = 1.25                                          // one letter brick, in studs

function build() {
  const cells: { x: number; y: number; c: string }[] = []
  LINES.forEach(([text, c], line) => {
    const left = -(text.length * 6 - 1) / 2
    ;[...text].forEach((ch, i) => FONT[ch]?.forEach((bits, row) => {
      for (let col = 0; col < 5; col++) if (bits & (16 >> col)) cells.push({ x: left + i * 6 + col, y: (1 - line) * 11 + 6 - row, c })
    }))
  })
  const group = new THREE.Group(), d = new THREE.Object3D(), colour = new THREE.Color()
  const stud = new THREE.CylinderGeometry(S * 0.3, S * 0.3, S * 0.25, 8); stud.rotateX(Math.PI / 2)
  const box = new THREE.BoxGeometry(S * 0.94, S * 0.94, S)
  // the letters, then a dark copy just behind so they read against the bright sky
  const layer = (geo: THREE.BufferGeometry, dx: number, z: number, shade: (c: string) => THREE.Color) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }), cells.length)
    cells.forEach((p, i) => { d.position.set((p.x + dx) * S, (p.y - dx) * S, z); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, shade(p.c)) })
    group.add(mesh)
  }
  layer(box, 0, 0, (c) => colour.set(c).multiplyScalar(0.8))
  layer(stud, 0, S * 0.6, (c) => colour.set(c))
  layer(box, 0.6, -S, () => colour.set('#160830'))
  return group
}

export function Tagline({ gate }: { gate: THREE.Vector3 }) {
  const aspect = useThree((s) => s.size.width / s.size.height)
  const scale = THREE.MathUtils.lerp(0.8, 0.6, THREE.MathUtils.clamp((aspect - 0.8) / 0.5, 0, 1))
  const text = useMemo(build, [])
  const ref = useRef<THREE.Group>(null)
  // the camera crosses `gate` through the gap between the two lines (8.5 bricks up)
  useFrame(({ clock }) => { ref.current?.position.set(gate.x, gate.y - 8.5 * S * scale + Math.sin(clock.elapsedTime * 0.6) * 0.3, gate.z) })
  return <group ref={ref} scale={scale}><primitive object={text} /></group>
}
