import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ALIEN_SIZE, KIND_SCALE, alienY, type Enemy } from '../../lib/invasion'

export function Alien({ enemy }: { enemy: Enemy }) {
  const group = useRef<THREE.Group>(null!)
  useFrame((state) => {
    if (!group.current) return
    group.current.position.set(enemy.x, alienY(enemy.x, enemy.z), enemy.z)
    group.current.rotation.y = Math.atan2(state.camera.position.x - enemy.x, state.camera.position.z - enemy.z)
    group.current.visible = enemy.alive
  })
  const color = enemy.kind === 'brute' ? '#7a1f1f' : enemy.kind === 'runner' ? '#ff6b3d' : '#4caf50'
  const scale = ALIEN_SIZE * KIND_SCALE[enemy.kind]
  return (
    <group ref={group} scale={scale}>
      <mesh position={[0, 0.7, 0]} castShadow>
        <boxGeometry args={[0.6, 0.7, 0.4]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <boxGeometry args={[0.45, 0.35, 0.35]} />
        <meshStandardMaterial color="#b5e61d" roughness={0.6} />
      </mesh>
      <mesh position={[-0.12, 1.3, 0.18]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#000" />
      </mesh>
      <mesh position={[0.12, 1.3, 0.18]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#000" />
      </mesh>
      <mesh position={[-0.4, 0.85, 0]}>
        <boxGeometry args={[0.18, 0.5, 0.18]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0.4, 0.85, 0]}>
        <boxGeometry args={[0.18, 0.5, 0.18]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[-0.18, 0.2, 0]}>
        <boxGeometry args={[0.2, 0.4, 0.2]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0.18, 0.2, 0]}>
        <boxGeometry args={[0.2, 0.4, 0.2]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  )
}
