import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { TARGETS } from '../../lib/flight'
import { dotFrag, dotVert, galaxyFrag, planetFrag, planetVert, quadVert, ringFrag } from '../../shaders/cosmos'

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

type Spin = { ball: THREE.Object3D; rate: number; moon?: { m: THREE.Object3D; r: number; speed: number; phase: number; tilt: number } }

export function Planets({ u, octaves }: { u: U; octaves: number }) {
  const spins = useRef<Spin[]>([])
  const groups = useMemo(() => {
    spins.current = []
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
      const spin: Spin = { ball, rate: 0.02 + (i % 3) * 0.012 }
      if (i < 2 || p.type === 0) {                                   // a moon on a slow, tilted orbit
        const moonMat = new THREE.ShaderMaterial({
          vertexShader: planetVert, fragmentShader: planetFrag, defines: { OCT: octaves },
          uniforms: { uTime: u.uTime, uSun: { value: sun }, uA: col(0x6b6f78), uB: col(0xb9bcc4), uC: col(0xe8e9ee), uAtm: col(0x000000), uType: { value: 2 }, uSeed: { value: i * 1.7 + 9 } },
        })
        const moon = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.2, 20, 14), moonMat)
        moon.frustumCulled = false; moon.renderOrder = -4
        g.add(moon)
        spin.moon = { m: moon, r: radius * (p.ring ? 2.9 : 2.3), speed: 0.12 + i * 0.03, phase: i * 2.1, tilt: 0.35 + i * 0.2 }
      }
      spins.current.push(spin)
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
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    for (const sp of spins.current) {
      sp.ball.rotation.y += dt * sp.rate
      const o = sp.moon
      if (o) { const a = o.phase + t * o.speed; o.m.position.set(Math.cos(a) * o.r, Math.sin(a) * o.r * Math.sin(o.tilt), Math.sin(a) * o.r * Math.cos(o.tilt)) }
    }
  })
  return <>{groups.map((g) => <primitive key={g.id} object={g} />)}</>
}


const TRAIL = 16, R = 2200
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Life in the sky: shooting stars across the view, and satellites circling the ship. */
export function Traffic({ u }: { u: U }) {
  const sats = useMemo(() => Array.from({ length: 3 }, (_, i) => {
    const axis = new THREE.Vector3(rand(-1, 1), rand(-0.4, 0.4) + (i === 0 ? 0.8 : 0), rand(-1, 1)).normalize()
    const start = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(0.3, 1, 0.2)).normalize()
    return { axis, start, speed: rand(0.016, 0.03) * (i % 2 ? -1 : 1), phase: rand(0, 6.28), blink: i < 2 }
  }), [])
  const rig = useMemo(() => {
    const mk = (n: number) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
      g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n).fill(3), 1))
      g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n), 1))
      g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3))
      return g
    }
    const m = () => new THREE.ShaderMaterial({ vertexShader: dotVert, fragmentShader: dotFrag, uniforms: { uPx: u.uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    return { meteor: mk(TRAIL * 2), sat: mk(sats.length), meteorMat: m(), satMat: m() }
  }, [u, sats])
  useEffect(() => {
    const t = rig.sat.getAttribute('aTint') as THREE.BufferAttribute, sz = rig.sat.getAttribute('aSize') as THREE.BufferAttribute
    sats.forEach((_s, i) => { t.setXYZ(i, 0.85, 0.95, 1); sz.setX(i, 5) })
    t.needsUpdate = sz.needsUpdate = true
    const mt = rig.meteor.getAttribute('aTint') as THREE.BufferAttribute
    for (let i = 0; i < TRAIL * 2; i++) mt.setXYZ(i, 0.7, 0.95, 1)
    mt.needsUpdate = true
  }, [rig, sats])

  // two meteors in flight at most; each lives about a second and runs along the sky in front of the ship
  const shots = useRef(Array.from({ length: 2 }, (_, i) => ({ t: -1, next: 1.5 + i * 3.2, head: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0 }))).current
  const a = useRef({ q: new THREE.Quaternion(), v: new THREE.Vector3(), w: new THREE.Vector3() }).current
  useFrame((state, delta) => {
    const now = state.clock.elapsedTime, dt = Math.min(0.1, delta)
    // meteors
    const pos = rig.meteor.getAttribute('position') as THREE.BufferAttribute, al = rig.meteor.getAttribute('aAlpha') as THREE.BufferAttribute, sz = rig.meteor.getAttribute('aSize') as THREE.BufferAttribute
    shots.forEach((s, k) => {
      if (s.t < 0 && now > s.next) {
        const f = u.uFwd.value
        a.v.set(rand(-0.55, 0.55), rand(-0.1, 0.5), rand(-0.2, 0.2)).add(f).normalize()          // start somewhere in view
        s.head.copy(a.v)
        s.dir.set(rand(-1, 1), rand(-0.7, 0.2), rand(-1, 1)).cross(a.v).normalize()               // tangent to the sky sphere
        s.speed = rand(0.4, 0.7); s.t = 0
      }
      for (let j = 0; j < TRAIL; j++) {
        const i = k * TRAIL + j
        if (s.t < 0) { al.setX(i, 0); continue }
        const back = j * 0.011, life = Math.min(1, s.t / 1.1)
        a.w.copy(s.head).addScaledVector(s.dir, s.speed * s.t - back).normalize().multiplyScalar(R)
        pos.setXYZ(i, a.w.x, a.w.y, a.w.z)
        al.setX(i, (1 - j / TRAIL) * Math.sin(Math.PI * life) * (s.t - back / s.speed > 0 ? 1 : 0))
        sz.setX(i, 4.5 - j * 0.22)
      }
      if (s.t >= 0) { s.t += dt || 0.016; if (s.t > 1.1) { s.t = -1; s.next = now + rand(5, 11) } }
    })
    pos.needsUpdate = al.needsUpdate = sz.needsUpdate = true
    // satellites: great-circle orbits around the ship
    const sp = rig.sat.getAttribute('position') as THREE.BufferAttribute, sa = rig.sat.getAttribute('aAlpha') as THREE.BufferAttribute
    sats.forEach((s, i) => {
      a.q.setFromAxisAngle(s.axis, s.phase + now * s.speed)
      a.w.copy(s.start).applyQuaternion(a.q).multiplyScalar(R * 0.9)
      sp.setXYZ(i, a.w.x, a.w.y, a.w.z)
      sa.setX(i, s.blink ? 0.45 + 0.55 * Math.max(0, Math.sin(now * 1.7 + i * 2)) ** 3 : 0.8)       // glints as they turn
    })
    sp.needsUpdate = sa.needsUpdate = true
  })
  return (
    <>
      <points geometry={rig.meteor} material={rig.meteorMat} frustumCulled={false} renderOrder={2} />
      <points geometry={rig.sat} material={rig.satMat} frustumCulled={false} renderOrder={2} />
    </>
  )
}
