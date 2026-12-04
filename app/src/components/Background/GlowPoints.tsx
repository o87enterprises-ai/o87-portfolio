import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { HH, R } from '../../config'
import { mkrnd } from '../../lib/textures'
import vert from '../../shaders/glowVertex.glsl?raw'
import frag from '../../shaders/glowFragment.glsl?raw'

export type GlowSpec = {
  count: number; colors: string[]; size: [number, number]; alpha: [number, number]
  drift: number; rise: number; twinkle: number; seed: number; minR?: number
}

/** Shared engine for spores and fireflies: one draw call per colour, motion + twinkle in the vertex shader. */
export function GlowPoints({ spec }: { spec: GlowSpec }) {
  const layers = useMemo(() => {
    const rnd = mkrnd(spec.seed)
    return spec.colors.map((hex, ci) => {
      const n = Math.round(spec.count / spec.colors.length)
      const pos = new Float32Array(n * 3), size = new Float32Array(n), phase = new Float32Array(n), alpha = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        const an = rnd() * Math.PI * 2, rad = (spec.minR ?? 0) + Math.sqrt(rnd()) * (R - 60 - (spec.minR ?? 0))
        pos.set([Math.cos(an) * rad, 20 + rnd() * (HH - 40), Math.sin(an) * rad], i * 3)
        size[i] = spec.size[0] + rnd() * (spec.size[1] - spec.size[0])
        phase[i] = rnd(); alpha[i] = spec.alpha[0] + rnd() * (spec.alpha[1] - spec.alpha[0])
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1))
      const mat = new THREE.ShaderMaterial({
        vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: ci * 7 }, uScale: { value: 360 }, uDrift: { value: spec.drift }, uRise: { value: spec.rise },
          uHeight: { value: HH }, uTwinkle: { value: spec.twinkle }, uColor: { value: new THREE.Color(hex) },
        },
      })
      const pts = new THREE.Points(geo, mat)
      pts.frustumCulled = false
      return pts
    })
  }, [spec])
  useEffect(() => () => layers.forEach((p) => { p.geometry.dispose(); (p.material as THREE.Material).dispose() }), [layers])
  useFrame(({ clock, gl }) => {
    const t = clock.elapsedTime, scale = gl.getDrawingBufferSize(new THREE.Vector2()).y / 2
    layers.forEach((p, i) => { const u = (p.material as THREE.ShaderMaterial).uniforms; u.uTime.value = t + i * 7; u.uScale.value = scale })
  })
  return <>{layers.map((p, i) => <primitive key={i} object={p} />)}</>
}
