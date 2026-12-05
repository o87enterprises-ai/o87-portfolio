import { PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import { EYE, FOV, START_Z, isMobile } from '../../config'
import { useStore } from '../../lib/store'
import { bindInput, cssScene, debugApi, frame, resize, rig, setVisible } from '../../lib/museum'
import { Fireflies } from '../Background/Fireflies'
import { FogLayer } from '../Background/FogLayer'
import { BioluminescentForest } from '../Background/BioluminescentForest'
import { VideoSurfaces } from '../Background/VideoSurfaces'
import { Spores } from '../Background/Spores'
import { Bloom } from '../Effects/Bloom'
import { applyParallax } from '../Effects/MouseParallax'
import { WaterReflections } from '../Effects/WaterReflections'
import { LogoPortal } from './LogoPortal'
import { Paintings } from './Paintings'

function Rig({ stage, cssHost, onVisible }: { stage: HTMLElement; cssHost: HTMLElement; onVisible: (v: boolean) => void }) {
  const { camera, gl, size } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.rotation.order = 'YXZ'; cam.position.set(0, EYE, START_Z)
    const css = new CSS3DRenderer(); cssHost.appendChild(css.domElement)
    rig.camera = cam; rig.canvas = gl.domElement; rig.stage = stage; rig.css = css
    const unbind = bindInput(stage, gl.domElement)
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((en) => { setVisible(en[0].isIntersecting); onVisible(en[0].isIntersecting) }) : null
    io?.observe(stage)
    ;(window as unknown as { __museum: unknown }).__museum = debugApi()
    return () => { unbind(); io?.disconnect(); css.domElement.remove(); rig.css = null; rig.camera = null; rig.canvas = null }
  }, [camera, gl, stage, cssHost, onVisible])
  useEffect(() => { resize() }, [size])
  useFrame((_, dt) => {
    frame(performance.now())
    applyParallax(camera as THREE.PerspectiveCamera, dt)
    rig.css?.render(cssScene, camera)
  })
  return null
}

export function HeroScene({ stage, cssHost }: { stage: HTMLElement; cssHost: HTMLElement }) {
  const mob = isMobile()
  const [onScreen, setOnScreen] = useState(true)
  const [low, setLow] = useState(false)                    // set once the frame rate proves too slow
  const walking = useStore((s) => s.phase === 'walk')
  const inside = useStore((s) => s.phase === 'inside')     // additive glow would wash over the site you are reading
  return (
    <Canvas
      flat
      frameloop={onScreen ? 'always' : 'never'}   // stop rendering 3D while the visitor reads the list below
      dpr={low ? 1 : mob ? [1, 1.5] : [1, Math.min(window.devicePixelRatio || 1, 2)]}
      gl={{ antialias: !mob, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: FOV, near: 10, far: 9000, position: [0, EYE, START_Z] }}
      style={{ position: 'absolute', inset: 0, zIndex: 2 }}
      onCreated={({ gl }) => { gl.setClearColor(0x000000, 0) }}
      aria-hidden="true"
    >
      {walking && onScreen && !low && <PerformanceMonitor onDecline={() => setLow(true)} />}
      <Rig stage={stage} cssHost={cssHost} onVisible={setOnScreen} />
      <BioluminescentForest />
      <VideoSurfaces playing={onScreen && !inside} inside={inside} />
      <Paintings />
      <LogoPortal />
      <group visible={!inside}>
        <WaterReflections />
        <FogLayer />
        <Spores />
        <Fireflies />
      </group>
      <Bloom off={inside} low={low} />
    </Canvas>
  )
}
