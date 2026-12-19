import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { entry } from '../../lib/entry'

type LeverProps = {
  position?: [number, number, number]
  onPull: () => void
  disabled?: boolean
}

export function Lever({ position = [2.2, 0, 2.2], onPull, disabled }: LeverProps) {
  const handle = useRef<THREE.Mesh>(null!)
  const [pulled, setPulled] = useState(false)
  const [hovered, setHovered] = useState(false)
  const progress = useRef(0)

  useFrame((_, delta) => {
    if (pulled && !entry.nav && !disabled) {      // out of walk mode: put the lever back for the next game
      setPulled(false)
      progress.current = 0
      handle.current.rotation.x = 0
      return
    }
    if (pulled && handle.current) {
      progress.current = Math.min(1, progress.current + delta * 3)
      handle.current.rotation.x = THREE.MathUtils.lerp(
        handle.current.rotation.x,
        0.9,
        progress.current
      )
    }
  })

  const handlePull = () => {
    if (disabled || pulled) return
    setPulled(true)
    onPull()
  }

  return (
    <group position={position} scale={7}>
      {/* Base */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.42, 0.16, 16]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.8} metalness={0.4} />
      </mesh>

      {/* Post */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 0.9, 12]} />
        <meshStandardMaterial color="#555" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Handle pivot */}
      <group position={[0, 0.95, 0]}>
        <mesh
          ref={handle}
          castShadow
          onClick={handlePull}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
        >
          <boxGeometry args={[0.12, 0.55, 0.12]} />
          <meshStandardMaterial
            color={hovered ? '#ff2a1a' : '#c0c0c0'}
            emissive={hovered ? '#ff2a1a' : '#000'}
            emissiveIntensity={hovered ? 0.6 : 0}
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>

        {/* Knob */}
        <mesh position={[0, 0.32, 0]} castShadow>
          <sphereGeometry args={[0.11, 16, 16]} />
          <meshStandardMaterial
            color="#ff2a1a"
            emissive="#ff2a1a"
            emissiveIntensity={0.8}
          />
        </mesh>
      </group>

      {/* Glow ring */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.46, 24]} />
        <meshBasicMaterial
          color="#ff2a1a"
          transparent
          opacity={hovered ? 0.6 : 0.25}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  )
}
