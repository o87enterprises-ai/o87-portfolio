import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { R } from '../../config'
import { floorTexture } from '../../lib/textures'
import { isMobile } from '../../config'
import vert from '../../shaders/riverVertex.glsl?raw'
import frag from '../../shaders/riverFragment.glsl?raw'

/** The forest floor and its glowing creek: moving energy streams, light pulses, ripples, reflection distortion. */
export function RiverShader() {
  const map = useMemo(() => floorTexture(), [])
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: {
      uMap: { value: map }, uTime: { value: 0 }, uSpeed: { value: 0.08 }, uBreath: { value: 1 },
      uSimple: { value: isMobile() ? 1 : 0 },
      uGlow: { value: new THREE.Color('#00EEFF') }, uSecondary: { value: new THREE.Color('#00A2FF') },
    },
  }), [map])
  useEffect(() => () => { map.dispose(); mat.dispose() }, [map, mat])
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    const pul = 0.94 + Math.sin(clock.elapsedTime * 1000 / 2200) * 0.06
    mat.uniforms.uBreath.value = pul
  })
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <circleGeometry args={[R + 4, 128]} />
    </mesh>
  )
}
