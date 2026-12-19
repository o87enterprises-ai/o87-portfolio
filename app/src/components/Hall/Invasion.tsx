import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FLOOR_Y, SAUCER } from '../Entry/world'
import { useInvasionVersion, getInvasion, tick, shoot, setPlayer, startInvasion } from '../../lib/invasion'
import { Alien } from './Alien'

export function Invasion() {
  const camera = useThree((s) => s.camera)
  useInvasionVersion()
  const state = getInvasion()
  const dirVec = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => { startInvasion() }, [])

  // what a shot looks like: a tracer from the gun hand, a flash at its start and a burst where it lands on an alien
  const tracer = useRef<THREE.Mesh>(null), flash = useRef<THREE.Mesh>(null), burst = useRef<THREE.Mesh>(null)
  const shot = useRef({ at: -1e9, hit: false })

  useFrame((_, dt) => {
    setPlayer(camera.position.x, camera.position.z)
    tick(Math.min(dt, 0.1))
    const age = performance.now() - shot.current.at
    if (tracer.current) tracer.current.visible = age < 140
    if (flash.current) flash.current.visible = age < 90
    if (burst.current) { burst.current.visible = shot.current.hit && age < 220; burst.current.scale.setScalar(1 + age / 60) }
  })

  useEffect(() => {
    const fire = () => {
      camera.getWorldDirection(dirVec)
      const hit = shoot([camera.position.x, camera.position.y, camera.position.z], [dirVec.x, dirVec.y, dirVec.z])
      if (!tracer.current || !flash.current || !burst.current) return
      const end = camera.position.clone().addScaledVector(dirVec, hit ?? 160)
      const from = new THREE.Vector3(1.4, -1.3, -4).applyQuaternion(camera.quaternion).add(camera.position)
      tracer.current.position.copy(from).lerp(end, 0.5); tracer.current.scale.z = from.distanceTo(end); tracer.current.lookAt(end)
      flash.current.position.copy(from); burst.current.position.copy(end)
      shot.current = { at: performance.now(), hit: hit !== null }
    }
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || (e.target instanceof Element && e.target.closest('button,a'))) return
      fire()
    }
    let last = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      e.preventDefault()                                    // never presses a focused button or scrolls
      if (performance.now() - last < 180) return            // held down: a steady stream
      last = performance.now(); fire()
    }
    window.addEventListener('mousedown', onClick); window.addEventListener('keydown', onKey); window.addEventListener('o87:fire', fire)
    return () => { window.removeEventListener('mousedown', onClick); window.removeEventListener('keydown', onKey); window.removeEventListener('o87:fire', fire) }
  }, [camera, dirVec])

  return (
    <>
      <mesh ref={tracer} visible={false}><boxGeometry args={[0.16, 0.16, 1]} /><meshBasicMaterial color="#ffe45c" toneMapped={false} fog={false} /></mesh>
      <mesh ref={flash} visible={false}><sphereGeometry args={[0.22, 10, 10]} /><meshBasicMaterial color="#fff3b0" toneMapped={false} fog={false} /></mesh>
      <mesh ref={burst} visible={false}><icosahedronGeometry args={[0.8, 0]} /><meshBasicMaterial color="#ff5a1f" toneMapped={false} fog={false} wireframe /></mesh>
      <ambientLight color="#ff2a1a" intensity={0.35} />
      <pointLight position={[0, FLOOR_Y + 8, SAUCER.cz + SAUCER.R * 0.8]} color="#ff2a1a" intensity={1600} distance={90} decay={1.6} />
      <pointLight position={[0, FLOOR_Y + 8, SAUCER.cz - 20]} color="#ff2a1a" intensity={400} distance={50} decay={1.6} />
      {state.enemies.map((e) => <Alien key={e.id} enemy={e} />)}
    </>
  )
}
