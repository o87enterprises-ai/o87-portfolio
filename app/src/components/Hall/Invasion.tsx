import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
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

  useFrame((_, dt) => {
    setPlayer(camera.position.x, camera.position.z)
    tick(Math.min(dt, 0.1))
  })

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0) return
      if (e.target instanceof Element && e.target.closest('button,a')) return
      camera.getWorldDirection(dirVec)
      shoot(
        [camera.position.x, camera.position.y, camera.position.z],
        [dirVec.x, dirVec.y, dirVec.z]
      )
    }
    window.addEventListener('mousedown', onClick)
    return () => window.removeEventListener('mousedown', onClick)
  }, [camera, dirVec])

  return (
    <>
      <ambientLight color="#ff2a1a" intensity={0.35} />
      <pointLight position={[0, FLOOR_Y + 8, SAUCER.cz + SAUCER.R * 0.8]} color="#ff2a1a" intensity={1600} distance={90} decay={1.6} />
      <pointLight position={[0, FLOOR_Y + 8, SAUCER.cz - 20]} color="#ff2a1a" intensity={400} distance={50} decay={1.6} />
      {state.enemies.map((e) => <Alien key={e.id} enemy={e} />)}
    </>
  )
}
