import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FLOOR_Y, SAUCER } from '../Entry/world'
import { entry } from '../../lib/entry'
import { useInvasionVersion, getInvasion, tick, shoot, melee, throwGrenade, setPlayer, startInvasion, alienY, BLAST, FUSE_MS } from '../../lib/invasion'
import { Alien } from './Alien'
import { Pickup } from './Pickup'

export function Invasion() {
  const camera = useThree((s) => s.camera)
  useInvasionVersion()
  const state = getInvasion()
  const dirVec = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => { startInvasion() }, [])
  useEffect(() => { if (state.gameOver && document.pointerLockElement) document.exitPointerLock() }, [state.gameOver])     // to type initials
  const swipe = useRef<THREE.Mesh>(null), swung = useRef(-1e9)

  // what a shot looks like: a tracer from the gun hand, a flash at its start and a burst where it lands on an alien
  const tracer = useRef<THREE.Mesh>(null), flash = useRef<THREE.Mesh>(null), burst = useRef<THREE.Mesh>(null)
  const shot = useRef({ at: -1e9, hit: false })

  // the trigger: one shot on press, more while held, and much faster with the automatic weapon
  const trigger = useRef({ down: false, last: 0, fire: () => {} })
  const nades = useRef<THREE.Group>(null)

  useFrame((_, dt) => {
    if (entry.paused) return
    const t = trigger.current, now = performance.now()
    if (t.down && now - t.last >= (now < getInvasion().autoUntil ? 90 : 220)) { t.last = now; t.fire() }
    const thrown = getInvasion().thrown
    nades.current?.children.forEach((m, i) => {
      const g = thrown[i]
      m.visible = !!g
      if (!g) return
      const age = now - g.at, k = Math.min(1, age / FUSE_MS)
      const floor = alienY(g.x, g.z)
      m.position.set(g.from[0] + (g.x - g.from[0]) * k, g.from[1] + (floor - g.from[1]) * k + Math.sin(k * Math.PI) * 9, g.from[2] + (g.z - g.from[2]) * k)
      m.scale.setScalar(age < FUSE_MS ? 0.7 : BLAST * Math.min(1, 0.3 + (age - FUSE_MS) / 300))
    })
    setPlayer(camera.position.x, camera.position.z)
    tick(Math.min(dt, 0.1))
    const since = performance.now() - swung.current
    if (swipe.current) {
      swipe.current.visible = since < 180
      swipe.current.position.set(0, -1, -5).applyQuaternion(camera.quaternion).add(camera.position)
      swipe.current.quaternion.copy(camera.quaternion); swipe.current.rotateZ(2.4 - since / 80)
    }
    const age = performance.now() - shot.current.at
    if (tracer.current) tracer.current.visible = age < 140
    if (flash.current) flash.current.visible = age < 90
    if (burst.current) { burst.current.visible = shot.current.hit && age < 220; burst.current.scale.setScalar(1 + age / 60) }
  })

  useEffect(() => {
    const fire = () => {
      if (entry.paused) return
      camera.getWorldDirection(dirVec)
      const hit = shoot([camera.position.x, camera.position.y, camera.position.z], [dirVec.x, dirVec.y, dirVec.z])
      if (!tracer.current || !flash.current || !burst.current) return
      const end = camera.position.clone().addScaledVector(dirVec, hit ?? 160)
      const from = new THREE.Vector3(1.4, -1.3, -4).applyQuaternion(camera.quaternion).add(camera.position)
      tracer.current.position.copy(from).lerp(end, 0.5); tracer.current.scale.z = from.distanceTo(end); tracer.current.lookAt(end)
      flash.current.position.copy(from); burst.current.position.copy(end)
      shot.current = { at: performance.now(), hit: hit !== null }
    }
    const swing = () => {
      if (entry.paused || performance.now() - swung.current < 400) return
      swung.current = performance.now()
      camera.getWorldDirection(dirVec)
      melee(dirVec.x, dirVec.z)
    }
    const onMelee = (e: KeyboardEvent) => { if (e.code === 'KeyF' && !e.repeat && !(e.target instanceof HTMLInputElement)) swing() }
    window.addEventListener('keydown', onMelee); window.addEventListener('o87:melee', swing)
    const t = trigger.current
    t.fire = fire
    const press = () => { t.down = true; if (performance.now() - t.last >= 90) { t.last = performance.now(); fire() } }
    const release = () => { t.down = false }
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || (e.target instanceof Element && e.target.closest('button,a'))) return
      press()
    }
    const onKey = (e: KeyboardEvent) => {
      if (entry.paused || e.code !== 'Space' || e.target instanceof HTMLInputElement) return
      e.preventDefault()                                    // never presses a focused button or scrolls
      if (!e.repeat) press()
    }
    const onKeyUp = (e: KeyboardEvent) => { if (e.code === 'Space') release() }
    const lob = () => {
      if (entry.paused) return
      camera.getWorldDirection(dirVec)
      throwGrenade([camera.position.x, camera.position.y, camera.position.z], [dirVec.x, dirVec.y, dirVec.z])
    }
    const onNade = (e: KeyboardEvent) => { if (e.code === 'KeyG' && !e.repeat && !(e.target instanceof HTMLInputElement)) lob() }
    const listen: [string, EventListener][] = [
      ['mousedown', onClick as EventListener], ['mouseup', release], ['blur', release], ['o87:pause', release],
      ['keydown', onKey as EventListener], ['keyup', onKeyUp as EventListener], ['keydown', onNade as EventListener],
      ['o87:trigger', ((e: CustomEvent<boolean>) => (e.detail ? press : release)()) as EventListener], ['o87:grenade', lob],
    ]
    listen.forEach(([n, f]) => window.addEventListener(n, f))
    return () => { window.removeEventListener('keydown', onMelee); window.removeEventListener('o87:melee', swing); listen.forEach(([n, f]) => window.removeEventListener(n, f)); t.down = false }
  }, [camera, dirVec])

  return (
    <>
      <mesh ref={tracer} visible={false}><boxGeometry args={[0.16, 0.16, 1]} /><meshBasicMaterial color="#ffe45c" toneMapped={false} fog={false} /></mesh>
      <mesh ref={flash} visible={false}><sphereGeometry args={[0.22, 10, 10]} /><meshBasicMaterial color="#fff3b0" toneMapped={false} fog={false} /></mesh>
      <mesh ref={burst} visible={false}><icosahedronGeometry args={[0.8, 0]} /><meshBasicMaterial color="#ff5a1f" toneMapped={false} fog={false} wireframe /></mesh>
      <mesh ref={swipe} visible={false}><torusGeometry args={[2, 0.12, 6, 24, 2]} /><meshBasicMaterial color="#e8fbff" toneMapped={false} fog={false} /></mesh>
      <group ref={nades}>
        {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} visible={false}><icosahedronGeometry args={[1, 1]} /><meshBasicMaterial color="#ff8a1f" toneMapped={false} fog={false} wireframe /></mesh>)}
      </group>
      {state.drops.map((d) => <Pickup key={d.id} drop={d} />)}
      <ambientLight color="#ff2a1a" intensity={0.35} />
      <pointLight position={[0, FLOOR_Y + 8, SAUCER.cz + SAUCER.R * 0.8]} color="#ff2a1a" intensity={1600} distance={90} decay={1.6} />
      <pointLight position={[0, FLOOR_Y + 8, SAUCER.cz - 20]} color="#ff2a1a" intensity={400} distance={50} decay={1.6} />
      {state.enemies.map((e) => <Alien key={e.id} enemy={e} />)}
    </>
  )
}
