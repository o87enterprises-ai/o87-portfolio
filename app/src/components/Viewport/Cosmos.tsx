import { useMemo } from 'react'
import * as THREE from 'three'
import { TARGETS } from '../../lib/flight'
import { galaxyFrag, planetFrag, planetVert, quadVert, ringFrag } from '../../shaders/cosmos'

type U = Record<string, THREE.IUniform>
const v3 = (hex: number) => new THREE.Color(hex).toArray() as [number, number, number]
const col = (hex: number) => ({ value: new THREE.Vector3(...v3(hex)) })

/** Fixed spots on the sky, chosen to stay clear of the project targets and of each other. */
function spots(count: number, minGap: number, pad: number[]) {
  const cand: THREE.Vector3[] = []
  for (let i = 0; i < 90; i++) {
    const y = 1 - 2 * ((i + 0.5) / 90), r = Math.sqrt(1 - y * y), a = i * 2.399963 + 1.1
    cand.push(new THREE.Vector3(Math.cos(a) * r, y * 0.9, Math.sin(a) * r).normalize())
  }
  const picked: THREE.Vector3[] = []
  const away = (c: THREE.Vector3, list: THREE.Vector3[], gap: number) => list.every((q) => c.angleTo(q) > gap)
  const avoid = TARGETS.map((t) => t.dir)
  // greedy, farthest-from-everything first; relax the gap if the sky is crowded
  for (let gap = 0.42; picked.length < count && gap > 0.1; gap -= 0.06)
    for (const c of cand) { if (picked.length >= count) break; if (away(c, avoid, gap) && away(c, picked, minGap + pad[picked.length] || minGap)) picked.push(c) }
  return picked
}

const GALAXIES = [
  { size: 900, tilt: 0.42, rot: 0.5, core: 0xfff0c8, arm: 0x6aa8ff },
  { size: 620, tilt: 0.9, rot: 2.2, core: 0xffd9f0, arm: 0xff5fb8 },
  { size: 760, tilt: 0.28, rot: 4.1, core: 0xfff4d6, arm: 0x57e6ff },
  { size: 520, tilt: 0.65, rot: 1.3, core: 0xffe6b8, arm: 0xb784ff },
  { size: 680, tilt: 0.5, rot: 5.4, core: 0xffffff, arm: 0xffa05a },
]

export function Galaxies({ u }: { u: U }) {
  const items = useMemo(() => {
    const at = spots(GALAXIES.length, 0.5, [])
    return GALAXIES.slice(0, at.length).map((g, i) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: quadVert, fragmentShader: galaxyFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        defines: { OCT: 2 },
        uniforms: { uTime: u.uTime, uTilt: { value: g.tilt }, uRot: { value: g.rot }, uSeed: { value: i * 3.7 + 1 }, uCore: col(g.core), uArm: col(g.arm) },
      })
      const m = new THREE.Mesh(new THREE.PlaneGeometry(g.size, g.size), mat)
      m.position.copy(at[i]).multiplyScalar(3500); m.lookAt(0, 0, 0); m.frustumCulled = false; m.renderOrder = -6
      return m
    })
  }, [u])
  return <>{items.map((m) => <primitive key={m.id} object={m} />)}</>
}

type Planet = { ang: number; type: 0 | 1 | 2; a: number; b: number; c: number; atm: number; ring?: [number, number]; dist: number }
const PLANETS: Planet[] = [
  { ang: 0.115, type: 0, a: 0xd9a066, b: 0x8a4f2a, c: 0xf3e0b0, atm: 0xffc88a, ring: [1.45, 2.4], dist: 3000 },   // ringed gas giant
  { ang: 0.062, type: 1, a: 0x1a63d8, b: 0x2f8a46, c: 0xb59a5a, atm: 0x6fb6ff, dist: 2700 },                      // ocean world
  { ang: 0.05, type: 2, a: 0xb6e8ff, b: 0x6aa6d8, c: 0xffffff, atm: 0x9fe0ff, dist: 2900 },                       // ice world
  { ang: 0.075, type: 0, a: 0x3a8f93, b: 0x15385e, c: 0x9fe6df, atm: 0x57e0d0, dist: 3200 },                      // teal giant
  { ang: 0.04, type: 2, a: 0x2a0d08, b: 0xc43a10, c: 0xffa63a, atm: 0xff6a2a, dist: 2600 },                       // lava world
]

export function Planets({ u, octaves }: { u: U; octaves: number }) {
  const groups = useMemo(() => {
    const at = spots(PLANETS.length, 0.7, [0, 0.1, 0, 0.1, 0])
    return PLANETS.slice(0, at.length).map((p, i) => {
      const dir = at[i], radius = Math.tan(p.ang) * p.dist
      const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(i % 2 ? 1 : -1)
      const sun = dir.clone().negate().multiplyScalar(0.55).add(side.multiplyScalar(0.9)).add(new THREE.Vector3(0, 0.25, 0)).normalize()
      const mat = new THREE.ShaderMaterial({
        vertexShader: planetVert, fragmentShader: planetFrag, defines: { OCT: octaves },
        uniforms: { uTime: u.uTime, uSun: { value: sun }, uA: col(p.a), uB: col(p.b), uC: col(p.c), uAtm: col(p.atm), uType: { value: p.type }, uSeed: { value: i * 5.3 + 2 } },
      })
      const g = new THREE.Group()
      g.position.copy(dir).multiplyScalar(p.dist)
      const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, octaves > 2 ? 48 : 32, octaves > 2 ? 32 : 22), mat)
      ball.frustumCulled = false; ball.renderOrder = -4; ball.rotation.y = i
      g.add(ball)
      if (p.ring) {
        const rm = new THREE.ShaderMaterial({
          vertexShader: /* glsl */`varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: ringFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          uniforms: { uA: col(0xe8cfa0), uB: col(0x9a7a52), uIn: { value: radius * p.ring[0] }, uOut: { value: radius * p.ring[1] } },
        })
        const ring = new THREE.Mesh(new THREE.RingGeometry(radius * p.ring[0], radius * p.ring[1], 96, 1), rm)
        ring.frustumCulled = false; ring.renderOrder = -3
        const tilt = new THREE.Group(); tilt.add(ring); tilt.rotation.set(1.25, 0, -0.35)
        const face = new THREE.Group(); face.add(tilt); face.lookAt(dir.clone().negate())
        g.add(face)
      }
      return g
    })
  }, [u, octaves])
  return <>{groups.map((g) => <primitive key={g.id} object={g} />)}</>
}
